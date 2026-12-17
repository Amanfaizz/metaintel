export function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return null;
  return num / denom;
}

export function buildHistogram(
  values: number[],
  bins: number,
  unitSuffix = ''
): Array<{ range: string; count: number }> {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return [{ range: `${min}${unitSuffix}`, count: values.length }];
  }

  const step = Math.ceil((max - min + 1) / bins);
  const buckets = Array.from({ length: bins }, (_, idx) => {
    const start = min + idx * step;
    const end = start + step - 1;
    return {
      range: `${start}-${end}${unitSuffix}`,
      count: 0,
      start,
      end,
    };
  });

  for (const v of values) {
    const idx = Math.min(bins - 1, Math.floor((v - min) / step));
    buckets[idx].count++;
  }

  return buckets.map(({ range, count }) => ({ range, count }));
}
