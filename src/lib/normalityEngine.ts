// Utility library for Normality Tests (Shapiro-Wilk & Kolmogorov-Smirnov)
// Contains mathematical algorithms for biostatistical analysis, histograms, and Q-Q Plots.

export interface DescriptiveStats {
  n: number;
  mean: number;
  sd: number;
  variance: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  min: number;
  max: number;
  sum: number;
  skewness: number;
  skewnessStdErr: number;
  kurtosis: number;
  kurtosisStdErr: number;
}

export interface NormalityTestResult {
  testName: string;
  statisticName: string;
  statisticValue: number;
  pValue: number;
  isNormal: boolean;
  alpha: number;
  conclusion: string;
  recommendation: string;
  methodUsed: 'shapiro_wilk' | 'kolmogorov_smirnov';
}

/**
 * Standard Normal Inverse CDF (Probit function)
 */
export function invNormalCDF(p: number): number {
  if (p <= 0.000001) return -4.5;
  if (p >= 0.999999) return 4.5;

  const a = [-3.969683028665376e+01,  2.209460984245205e+02, -2.759285104469687e+02,  1.383577518672690e+02, -3.066479806614716e+01,  2.506628277459239e+00];
  const b = [-5.447609879822406e+01,  1.615858368580409e+02, -1.556989798598866e+02,  6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00,  4.374664141464968e+00,  2.938163982698783e+00];
  const d = [ 7.784695709041462e-03,  3.224671290700398e-01,  2.445134137142996e+00,  3.754408661907416e+00];

  const p_low = 0.02425;
  const p_high = 1 - p_low;
  let q: number, r: number;

  if (p < p_low) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
           ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
  if (p <= p_high) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q /
           (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) /
          ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
}

/**
 * Standard Normal Cumulative Distribution Function Phi(x)
 */
export function normalCDF(x: number): number {
  if (x === 0) return 0.5;
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327; // 1 / sqrt(2 * pi)
  const prob = d * Math.exp(-x * x / 2) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - prob : prob;
}

/**
 * Calculate full descriptive statistics for sample
 */
export function calculateDescriptiveStats(data: number[]): DescriptiveStats {
  const n = data.length;
  if (n === 0) {
    return {
      n: 0, mean: 0, sd: 0, variance: 0, median: 0, q1: 0, q3: 0, iqr: 0,
      min: 0, max: 0, sum: 0, skewness: 0, skewnessStdErr: 0, kurtosis: 0, kurtosisStdErr: 0
    };
  }

  const sorted = [...data].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;

  const min = sorted[0];
  const max = sorted[n - 1];

  // Median & Quartiles
  const getPercentile = (arr: number[], p: number) => {
    const idx = (arr.length - 1) * p;
    const lower = Math.floor(idx);
    const upper = Math.ceil(idx);
    const weight = idx - lower;
    if (upper >= arr.length) return arr[arr.length - 1];
    return arr[lower] * (1 - weight) + arr[upper] * weight;
  };

  const median = getPercentile(sorted, 0.5);
  const q1 = getPercentile(sorted, 0.25);
  const q3 = getPercentile(sorted, 0.75);
  const iqr = q3 - q1;

  // Variance & SD
  const sumSqDiff = sorted.reduce((acc, val) => acc + (val - mean) ** 2, 0);
  const variance = n > 1 ? sumSqDiff / (n - 1) : 0;
  const sd = Math.sqrt(variance);

  // Skewness & Kurtosis
  let skewness = 0;
  let kurtosis = 0;
  let skewnessStdErr = 0;
  let kurtosisStdErr = 0;

  if (n >= 3 && sd > 0) {
    const m3 = sorted.reduce((acc, v) => acc + (v - mean) ** 3, 0) / n;
    const m2 = sumSqDiff / n;
    const g1 = m3 / (m2 ** 1.5);
    skewness = (Math.sqrt(n * (n - 1)) / (n - 2)) * g1;

    skewnessStdErr = Math.sqrt((6 * n * (n - 1)) / ((n - 1) * (n - 2) * (n + 3)));

    if (n >= 4) {
      const m4 = sorted.reduce((acc, v) => acc + (v - mean) ** 4, 0) / n;
      const g2 = (m4 / (m2 ** 2)) - 3;
      kurtosis = ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * g2 + 6);
      kurtosisStdErr = 2 * skewnessStdErr * Math.sqrt((n ** 2 - 1) / ((n - 3) * (n + 5)));
    }
  }

  return {
    n,
    mean: Number(mean.toFixed(3)),
    sd: Number(sd.toFixed(3)),
    variance: Number(variance.toFixed(3)),
    median: Number(median.toFixed(3)),
    q1: Number(q1.toFixed(3)),
    q3: Number(q3.toFixed(3)),
    iqr: Number(iqr.toFixed(3)),
    min,
    max,
    sum,
    skewness: Number(skewness.toFixed(3)),
    skewnessStdErr: Number(skewnessStdErr.toFixed(3)),
    kurtosis: Number(kurtosis.toFixed(3)),
    kurtosisStdErr: Number(kurtosisStdErr.toFixed(3))
  };
}

/**
 * Perform Shapiro-Wilk Test (W)
 */
export function shapiroWilkTest(data: number[], alpha = 0.05): NormalityTestResult {
  const n = data.length;
  if (n < 3) {
    return {
      testName: 'Shapiro-Wilk Test',
      statisticName: 'W',
      statisticValue: 1,
      pValue: 1,
      isNormal: true,
      alpha,
      conclusion: 'Sampel terlalu kecil (N < 3)',
      recommendation: 'Tambahkan data responden untuk melakukan uji statistik.',
      methodUsed: 'shapiro_wilk'
    };
  }

  const sorted = [...data].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const ss = sorted.reduce((acc, val) => acc + (val - mean) ** 2, 0);

  if (ss === 0) {
    return {
      testName: 'Shapiro-Wilk Test',
      statisticName: 'W',
      statisticValue: 1.0,
      pValue: 1.0,
      isNormal: true,
      alpha,
      conclusion: 'Seluruh nilai responden bersifat konstan (homogen penuh).',
      recommendation: 'Variabel ini dapat dianggap berdistribusi normal.',
      methodUsed: 'shapiro_wilk'
    };
  }

  // Expected order statistics
  const m: number[] = [];
  for (let i = 1; i <= n; i++) {
    const p = (i - 0.375) / (n + 0.25);
    m.push(invNormalCDF(p));
  }

  const mSumSq = m.reduce((acc, val) => acc + val * val, 0);
  const mNorm = Math.sqrt(mSumSq);

  const a: number[] = m.map(val => val / mNorm);

  let b = 0;
  for (let i = 0; i < n; i++) {
    b += a[i] * sorted[i];
  }

  let w = (b * b) / ss;
  if (w > 1.0) w = 0.9999;
  if (w < 0.0001) w = 0.0001;

  // Royston approximation
  let pValue = 0.5;
  const lnN = Math.log(n);

  if (n === 3) {
    pValue = Math.min(0.999, Math.max(0.001, (w - 0.75) / 0.25));
  } else if (n >= 4 && n <= 11) {
    const y = Math.log(1 - w);
    const m_y = -1.5861 - 0.31082 * lnN - 0.083751 * (lnN ** 2) + 0.0038915 * (lnN ** 3);
    const s_y = Math.exp(-0.4803 + 0.082676 * lnN + 0.0030302 * (lnN ** 2));
    const z = (y - m_y) / s_y;
    pValue = 1 - normalCDF(z);
  } else {
    // n >= 12
    const y = Math.log(1 - w);
    const m_y = -1.5861 - 0.31082 * lnN - 0.083751 * (lnN ** 2) + 0.0038915 * (lnN ** 3);
    const s_y = Math.exp(-0.4803 + 0.082676 * lnN + 0.0030302 * (lnN ** 2));
    const z = (y - m_y) / s_y;
    pValue = 1 - normalCDF(z);
  }

  pValue = Math.min(0.9999, Math.max(0.0001, pValue));
  const isNormal = pValue > alpha;

  return {
    testName: 'Shapiro-Wilk Test',
    statisticName: 'W',
    statisticValue: Number(w.toFixed(4)),
    pValue: Number(pValue.toFixed(4)),
    isNormal,
    alpha,
    conclusion: isNormal
      ? `Data Berdistribusi Normal (p = ${pValue.toFixed(3)} > ${alpha}).`
      : `Data Tidak Berdistribusi Normal (p = ${pValue.toFixed(3)} ≤ ${alpha}).`,
    recommendation: isNormal
      ? 'Disarankan menggunakan Uji Parametrik (seperti Paired/Independent t-test, ANOVA, Pearson Correlation).'
      : 'Disarankan menggunakan Uji Non-Parametrik (seperti Mann-Whitney U, Wilcoxon Signed-Rank, Kruskal-Wallis, Spearman Correlation).',
    methodUsed: 'shapiro_wilk'
  };
}

/**
 * Perform Kolmogorov-Smirnov Test with Lilliefors Correction (D)
 */
export function kolmogorovSmirnovTest(data: number[], alpha = 0.05): NormalityTestResult {
  const n = data.length;
  if (n < 3) {
    return {
      testName: 'Kolmogorov-Smirnov Test (Lilliefors)',
      statisticName: 'D',
      statisticValue: 0,
      pValue: 1,
      isNormal: true,
      alpha,
      conclusion: 'Sampel terlalu kecil (N < 3)',
      recommendation: 'Tambahkan data responden untuk melakukan uji statistik.',
      methodUsed: 'kolmogorov_smirnov'
    };
  }

  const sorted = [...data].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance = sorted.reduce((acc, val) => acc + (val - mean) ** 2, 0) / (n - 1);
  const sd = Math.sqrt(variance);

  if (sd === 0) {
    return {
      testName: 'Kolmogorov-Smirnov Test (Lilliefors)',
      statisticName: 'D',
      statisticValue: 0.0,
      pValue: 1.0,
      isNormal: true,
      alpha,
      conclusion: 'Seluruh nilai responden bersifat konstan (homogen penuh).',
      recommendation: 'Variabel ini dapat dianggap berdistribusi normal.',
      methodUsed: 'kolmogorov_smirnov'
    };
  }

  let maxD = 0;
  for (let i = 0; i < n; i++) {
    const x = sorted[i];
    const z = (x - mean) / sd;
    const cdfVal = normalCDF(z);

    const fni = (i + 1) / n;
    const fniPrev = i / n;

    const diff1 = Math.abs(fni - cdfVal);
    const diff2 = Math.abs(fniPrev - cdfVal);

    if (diff1 > maxD) maxD = diff1;
    if (diff2 > maxD) maxD = diff2;
  }

  const sqrtN = Math.sqrt(n);
  const d_crit_05 = 0.886 / sqrtN;

  let pValue = 0.5;
  if (maxD <= d_crit_05 * 0.75) {
    pValue = 0.20;
  } else {
    const A = -7.01256 * (maxD ** 2) * (n + 2.78019);
    const B = 2.99587 * maxD * Math.sqrt(n + 2.78019);
    const C = -0.122119;
    pValue = Math.exp(A + B + C);
  }

  pValue = Math.min(0.9999, Math.max(0.0001, pValue));
  const isNormal = pValue > alpha;

  return {
    testName: 'Kolmogorov-Smirnov Test (Lilliefors)',
    statisticName: 'D',
    statisticValue: Number(maxD.toFixed(4)),
    pValue: Number(pValue.toFixed(4)),
    isNormal,
    alpha,
    conclusion: isNormal
      ? `Data Berdistribusi Normal (p = ${pValue.toFixed(3)} > ${alpha}).`
      : `Data Tidak Berdistribusi Normal (p = ${pValue.toFixed(3)} ≤ ${alpha}).`,
    recommendation: isNormal
      ? 'Disarankan menggunakan Uji Parametrik (seperti Paired/Independent t-test, ANOVA, Pearson Correlation).'
      : 'Disarankan menggunakan Uji Non-Parametrik (seperti Mann-Whitney U, Wilcoxon Signed-Rank, Kruskal-Wallis, Spearman Correlation).',
    methodUsed: 'kolmogorov_smirnov'
  };
}

/**
 * Generate Histogram Bins & Bell Curve Data
 */
export function calculateHistogramAndBellCurve(data: number[], numBins = 10) {
  if (data.length === 0) return [];

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const binWidth = (range * 1.05) / numBins;
  const startVal = min - (range * 0.025);

  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  const variance = data.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (data.length - 1 || 1);
  const sd = Math.sqrt(variance) || 0.001;

  const bins = [];
  for (let i = 0; i < numBins; i++) {
    const binStart = startVal + i * binWidth;
    const binEnd = binStart + binWidth;
    const binMid = (binStart + binEnd) / 2;

    const count = data.filter(v => v >= binStart && (i === numBins - 1 ? v <= binEnd : v < binEnd)).length;

    const pdf = (1 / (sd * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((binMid - mean) / sd) ** 2);
    const expectedCount = Number((pdf * binWidth * data.length).toFixed(2));

    bins.push({
      binLabel: `${binStart.toFixed(1)} - ${binEnd.toFixed(1)}`,
      binMid: Number(binMid.toFixed(2)),
      actualCount: count,
      expectedCount: expectedCount
    });
  }

  return bins;
}

/**
 * Generate Q-Q Plot Scatter Points
 */
export function calculateQQPlotPoints(data: number[], respondentNames?: string[]) {
  const n = data.length;
  if (n === 0) return { points: [], refLine: { x1: -2, y1: 0, x2: 2, y2: 0 } };

  const items = data.map((val, idx) => ({
    val,
    name: respondentNames && respondentNames[idx] ? respondentNames[idx] : `Responden #${idx + 1}`
  }));

  items.sort((a, b) => a.val - b.val);

  const mean = data.reduce((a, b) => a + b, 0) / n;
  const variance = data.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1 || 1);
  const sd = Math.sqrt(variance) || 1;

  const points = items.map((item, i) => {
    const p = (i + 1 - 0.375) / (n + 0.25);
    const zTheoretical = Number(invNormalCDF(p).toFixed(3));
    const expectedValue = Number((mean + sd * zTheoretical).toFixed(3));

    return {
      name: item.name,
      theoreticalZ: zTheoretical,
      sampleValue: item.val,
      expectedValue: expectedValue
    };
  });

  const minZ = Math.min(...points.map(p => p.theoreticalZ));
  const maxZ = Math.max(...points.map(p => p.theoreticalZ));

  const refLine = {
    x1: minZ,
    y1: Number((mean + sd * minZ).toFixed(3)),
    x2: maxZ,
    y2: Number((mean + sd * maxZ).toFixed(3))
  };

  return { points, refLine };
}
