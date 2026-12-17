import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'default' | 'indigo' | 'emerald' | 'amber';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  accent = 'default',
}) => {
  const accentText =
    accent === 'indigo'
      ? 'text-indigo-400'
      : accent === 'emerald'
      ? 'text-emerald-400'
      : accent === 'amber'
      ? 'text-amber-400'
      : 'text-[#F3F4F6]';

  return (
    <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 transition-colors hover:border-[#2E323C]">
      <div className="text-xs font-medium text-[#9CA3AF]">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tracking-tight ${accentText}`}>{value}</div>
      {sublabel && <div className="mt-1 text-[11px] text-[#6B7280]">{sublabel}</div>}
    </div>
  );
};
