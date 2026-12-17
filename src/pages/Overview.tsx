import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { StatCard } from '../components/common/StatCard';
import { buildHistogram } from '../utils/stats';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#16181D',
  border: '1px solid #2A2E37',
  borderRadius: '6px',
  fontSize: '12px',
  color: '#F3F4F6',
};

const SPLIT_COLORS = ['#6366F1', '#10B981', '#F59E0B'];

export const Overview: React.FC = () => {
  const { records, loadingDataset, datasetError, tokenizerMeta } = useAppContext();

  const stats = useMemo(() => {
    const total = records.length;
    const train = records.filter((r) => r.split === 'train').length;
    const validation = records.filter((r) => r.split === 'validation').length;
    const test = records.filter((r) => r.split === 'test').length;
    const withMissing = records.filter((r) => r.has_missing_metadata).length;
    const avgRawWords =
      total > 0
        ? Math.round(records.reduce((s, r) => s + r.raw_word_count, 0) / total)
        : 0;
    const preprocessedCount = records.filter((r) => r.operations.length > 0).length;

    // Split distribution
    const splitData = [
      { name: 'Train', count: train },
      { name: 'Validation', count: validation },
      { name: 'Test', count: test },
    ];

    // Word count histogram
    const lengthDist = buildHistogram(
      records.map((r) => r.raw_word_count),
      8,
      ' w'
    );

    // Missing metadata field distribution
    const missingFieldCounts = new Map<string, number>();
    let completeCount = 0;
    for (const r of records) {
      if (!r.has_missing_metadata) {
        completeCount++;
      } else {
        for (const f of r.missing_field_names) {
          missingFieldCounts.set(f, (missingFieldCounts.get(f) ?? 0) + 1);
        }
      }
    }
    const missingDist = [
      { field: 'Complete (No missing)', count: completeCount },
      ...Array.from(missingFieldCounts.entries()).map(([field, count]) => ({
        field,
        count,
      })),
    ];

    // Raw vs Cleaned word counts by split
    const rawVsCleanedBySplit = (['train', 'validation', 'test'] as const).map((sp) => {
      const subset = records.filter((r) => r.split === sp);
      return {
        split: sp.charAt(0).toUpperCase() + sp.slice(1),
        rawWords: subset.reduce((s, r) => s + r.raw_word_count, 0),
        cleanedWords: subset.reduce((s, r) => s + r.cleaned_word_count, 0),
      };
    });

    // Category distribution
    const catMap = new Map<string, number>();
    for (const r of records) {
      catMap.set(r.document_type, (catMap.get(r.document_type) ?? 0) + 1);
    }
    const categoryDist = Array.from(catMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      train,
      validation,
      test,
      withMissing,
      avgRawWords,
      preprocessedCount,
      splitData,
      lengthDist,
      missingDist,
      rawVsCleanedBySplit,
      categoryDist,
    };
  }, [records]);

  if (loadingDataset) {
    return <div className="py-16 text-center text-sm text-[#9CA3AF]">Loading corpus metadata…</div>;
  }

  if (datasetError) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        {datasetError}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">Corpus Overview</h1>
          <p className="text-xs text-[#9CA3AF]">
            Real-time statistics derived from dataset CSVs. All records are synthetic research documents.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#9CA3AF]">
          <AlertCircle className="h-3.5 w-3.5 text-indigo-400" />
          Synthetic Dataset (v4) · Gold labels isolated
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Total Documents"
          value={stats.total.toLocaleString()}
          sublabel="Synthetic TXT corpus"
        />
        <StatCard
          label="Split (Train / Val / Test)"
          value={`${stats.train} / ${stats.validation} / ${stats.test}`}
          sublabel="70% / 15% / 15% stratified"
          accent="indigo"
        />
        <StatCard
          label="Missing Metadata Docs"
          value={stats.withMissing.toLocaleString()}
          sublabel={`${((stats.withMissing / Math.max(1, stats.total)) * 100).toFixed(1)}% have intentional gaps`}
          accent="amber"
        />
        <StatCard
          label="Average Word Count"
          value={stats.avgRawWords.toLocaleString()}
          sublabel="Words per raw document"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          label="Preprocessing Status"
          value={`${stats.preprocessedCount.toLocaleString()} / ${stats.total.toLocaleString()} cleaned`}
          sublabel="Conservative NFC + whitespace normalisation"
          accent="emerald"
        />
        <StatCard
          label="Token Analysis Status"
          value={tokenizerMeta.status}
          sublabel={
            tokenizerMeta.measuredCount === 0
              ? 'Pending measurement — run local tokenizer in Tokenization Lab'
              : `${tokenizerMeta.measuredCount}/${tokenizerMeta.totalCount} measured (${tokenizerMeta.tokenizerName})`
          }
          accent={tokenizerMeta.status === 'Completed' ? 'emerald' : 'amber'}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            Dataset Split Distribution
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.splitData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                >
                  {stats.splitData.map((_, idx) => (
                    <Cell key={idx} fill={SPLIT_COLORS[idx % SPLIT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex justify-center gap-4 text-xs text-[#9CA3AF]">
            {stats.splitData.map((s, idx) => (
              <div key={s.name} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: SPLIT_COLORS[idx] }}
                />
                {s.name}: {s.count}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 lg:col-span-2">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            Document Length Distribution (Raw Words)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.lengthDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                <XAxis dataKey="range" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Documents" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            Missing Metadata Field Distribution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.missingDist} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                <XAxis type="number" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                <YAxis
                  dataKey="field"
                  type="category"
                  width={130}
                  tick={{ fill: '#9CA3AF', fontSize: 11 }}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Documents" fill="#F59E0B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            Raw vs Cleaned Word Counts by Split
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.rawVsCleanedBySplit}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                <XAxis dataKey="split" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="rawWords" name="Raw Words" fill="#6366F1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="cleanedWords" name="Cleaned Words" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Chart Row 3: Category Distribution */}
      <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
          Document Category (Genre) Distribution
        </h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.categoryDist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
              <XAxis
                dataKey="category"
                tick={{ fill: '#9CA3AF', fontSize: 11 }}
                interval={0}
                angle={-18}
                textAnchor="end"
                height={55}
              />
              <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              <Bar dataKey="count" name="Documents" fill="#818CF8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
