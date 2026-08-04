import { RespondentData } from '../types';
import { ContinuousVarKey, CategoricalVarX, CategoricalVarY, getNumericValue, CONTINUOUS_LABELS } from '../components/BivariateAnalysisView';

// --- SPSS Helper Utility Functions ---

function normalCDF(z: number): number {
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const d = 0.3989422804014327; // 1 / sqrt(2*pi)
  const prob = d * Math.exp(-absZ * absZ / 2) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - prob : prob;
}

function twoTailedNormalPValue(z: number): number {
  const p = normalCDF(Math.abs(z));
  return Math.max(0, Math.min(1, 2 * (1 - p)));
}

function logGamma(z: number): number {
  const p = [
    676.5203681218851,
    -1259.139216722289,
    771.3234287776531,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.984369578019571e-6,
    1.5056327351493116e-7
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  z -= 1;
  let x = 0.99999999999980993;
  for (let i = 0; i < p.length; i++) {
    x += p[i] / (z + i + 1);
  }
  const t = z + p.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let term = 1 / a;
    for (let n = 1; n < 100; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < 1e-12) break;
    }
    return Math.exp(-x + a * Math.log(x) - logGamma(a)) * sum;
  } else {
    let f = 1 + x - a;
    let c = 1 / 1e-30;
    let d = 1 / f;
    let h = d;
    for (let i = 1; i < 100; i++) {
      const an = -i * (i - a);
      const bn = f + 2;
      f = bn;
      d = an * d + bn;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = bn + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-12) break;
    }
    const Q = Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
    return 1 - Q;
  }
}

function chiSquarePValue(chi2: number, df: number): number {
  if (df <= 0 || chi2 <= 0) return 1;
  const p = gammaP(df / 2, chi2 / 2);
  return Math.max(0, Math.min(1, 1 - p));
}

function tDistributionPValue(t: number, df: number): number {
  if (df <= 0) return 1;
  const absT = Math.abs(t);
  const z = absT * Math.sqrt(1 - 1 / (4 * df)) / Math.sqrt(1 + absT * absT / (2 * df));
  return twoTailedNormalPValue(z);
}

function logFactorial(n: number): number {
  if (n <= 1) return 0;
  let ans = 0;
  for (let i = 2; i <= n; i++) {
    ans += Math.log(i);
  }
  return ans;
}

function fishersExact2x2(a: number, b: number, c: number, d: number): { pTwoTailed: number; pOneTailed: number } {
  const n = a + b + c + d;
  const logDenom = logFactorial(a + b) + logFactorial(c + d) + logFactorial(a + c) + logFactorial(b + d) - logFactorial(n);

  const hyperProb = (k1: number, k2: number, k3: number, k4: number) => {
    const logP = logDenom - (logFactorial(k1) + logFactorial(k2) + logFactorial(k3) + logFactorial(k4));
    return Math.exp(logP);
  };

  const pObserved = hyperProb(a, b, c, d);
  let sumTwoTailed = 0;
  let sumOneTailed = 0;

  const minA = Math.max(0, (a + b) - (b + d));
  const maxA = Math.min(a + b, a + c);

  for (let x = minA; x <= maxA; x++) {
    const y = (a + b) - x;
    const z = (a + c) - x;
    const w = (c + d) - z;

    const pX = hyperProb(x, y, z, w);
    if (pX <= pObserved + 1e-10) {
      sumTwoTailed += pX;
    }
    if (x >= a) {
      sumOneTailed += pX;
    }
  }

  return {
    pTwoTailed: Math.min(1, sumTwoTailed),
    pOneTailed: Math.min(1, sumOneTailed)
  };
}

export interface SpssVariableDef {
  name: string;
  label: string;
  type: 'NUMERIC' | 'STRING';
  measure: 'NOMINAL' | 'ORDINAL' | 'SCALE';
  valueLabels?: Record<number, string>;
  getValueCode: (r: RespondentData, index: number) => number;
}

export const SPSS_VARIABLE_DEFINITIONS: SpssVariableDef[] = [
  {
    name: 'id',
    label: 'Nomor ID Responden',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (_, idx) => idx + 1
  },
  {
    name: 'gender',
    label: 'Jenis Kelamin Pasien',
    type: 'NUMERIC',
    measure: 'NOMINAL',
    valueLabels: {
      1: 'Laki-laki',
      2: 'Perempuan'
    },
    getValueCode: (r) => (r.jenisKelamin === 'Perempuan' ? 2 : 1)
  },
  {
    name: 'umur',
    label: 'Umur Pasien (Tahun)',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'umur')
  },
  {
    name: 'kelompok_umur',
    label: 'Kelompok Umur Pasien',
    type: 'NUMERIC',
    measure: 'ORDINAL',
    valueLabels: {
      1: '5-10 tahun',
      2: '10-18 tahun',
      3: '18-60 tahun',
      4: '60+ tahun'
    },
    getValueCode: (r) => {
      if (r.kelompokUmur === '5-10') return 1;
      if (r.kelompokUmur === '10-18') return 2;
      if (r.kelompokUmur === '18-60') return 3;
      if (r.kelompokUmur === '60+') return 4;
      return 3;
    }
  },
  {
    name: 'pendidikan',
    label: 'Tingkat Pendidikan',
    type: 'NUMERIC',
    measure: 'ORDINAL',
    valueLabels: {
      1: 'SD / Tidak Sekolah',
      2: 'SMP',
      3: 'SMA / SMK',
      4: 'Perguruan Tinggi (S1/S2/S3/Diploma)'
    },
    getValueCode: (r) => {
      const p = (r.pendidikan || '').toString().toUpperCase();
      if (p.includes('TIDAK') || p === 'SD') return 1;
      if (p === 'SMP') return 2;
      if (p.includes('SMA') || p.includes('SMK')) return 3;
      return 4; // D1-D4, S1, S2, S3
    }
  },
  {
    name: 'ohis_score',
    label: 'Skor Kebersihan Mulut OHI-S',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'ohisScore')
  },
  {
    name: 'kategori_ohis',
    label: 'Kategori Kebersihan OHI-S / Plak',
    type: 'NUMERIC',
    measure: 'ORDINAL',
    valueLabels: {
      1: 'Baik (0.0 - 1.2)',
      2: 'Sedang (1.3 - 3.0)',
      3: 'Buruk (>3.0)'
    },
    getValueCode: (r) => {
      const score = getNumericValue(r, 'ohisScore');
      if (score <= 1.2) return 1;
      if (score <= 3.0) return 2;
      return 3;
    }
  },
  {
    name: 'dmft_index',
    label: 'Indeks DMF-T Gigi Tetap',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'dmft')
  },
  {
    name: 'kategori_dmft',
    label: 'Kategori Keparahan DMF-T',
    type: 'NUMERIC',
    measure: 'ORDINAL',
    valueLabels: {
      1: 'Rendah / Sangat Rendah (0.0 - 2.6)',
      2: 'Sedang (2.7 - 4.4)',
      3: 'Tinggi / Sangat Tinggi (>= 4.5)'
    },
    getValueCode: (r) => {
      const d = getNumericValue(r, 'dmft');
      if (d <= 2.6) return 1;
      if (d <= 4.4) return 2;
      return 3;
    }
  },
  {
    name: 'deft_index',
    label: 'Indeks def-t Gigi Sulung',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'deft')
  },
  {
    name: 'gigi_karies',
    label: 'Jumlah Gigi Berlubang (Decay)',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'gigiTetapKaries')
  },
  {
    name: 'gigi_tumpatan',
    label: 'Jumlah Gigi Ditambal (Filling)',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'gigiTetapTumpatan')
  },
  {
    name: 'gigi_dicabut',
    label: 'Jumlah Gigi Dicabut (Missing)',
    type: 'NUMERIC',
    measure: 'SCALE',
    getValueCode: (r) => getNumericValue(r, 'gigiTetapDicabut')
  },
  {
    name: 'kondisi_mukosa',
    label: 'Kondisi Mukosa Oral',
    type: 'NUMERIC',
    measure: 'NOMINAL',
    valueLabels: {
      0: 'Normal / Sehat',
      1: 'Berkelainan / Lesi Oral'
    },
    getValueCode: (r) => ((r.mukosa?.lesiMukosaOral || r.mukosa?.gusiBerdarah) ? 1 : 0)
  },
  {
    name: 'status_rujukan',
    label: 'Status Rujukan / RTL',
    type: 'NUMERIC',
    measure: 'NOMINAL',
    valueLabels: {
      0: 'Tidak Rujuk (Rawat Mandiri)',
      1: 'Perlu Rujukan Medis'
    },
    getValueCode: (r) => {
      const isRujuk = (r as any).statusRujukan || r.tindakLanjut?.perluDirujuk || (r.ohis?.kategori === 'Buruk' || (r.dmft ?? 0) >= 3);
      return isRujuk ? 1 : 0;
    }
  }
];

export interface SpssCrosstabResult {
  rowVarLabel: string;
  colVarLabel: string;
  categoriesX: string[];
  categoriesY: string[];
  observedMatrix: number[][];
  expectedMatrix: number[][];
  rowPercents: number[][];
  colPercents: number[][];
  totalPercents: number[][];
  totalN: number;
  pearsonChi2: { value: number; df: number; pValue: number };
  continuityCorrection?: { value: number; df: number; pValue: number };
  likelihoodRatio: { value: number; df: number; pValue: number };
  fisherExact?: { pTwoTailed: number; pOneTailed: number };
  linearByLinear: { value: number; df: number; pValue: number };
  phi?: number;
  cramersV?: number;
  contingencyCoeff?: number;
  oddsRatio2x2?: { ratio: number; ciLower: number; ciUpper: number };
}

export interface SpssGroupStatsRow {
  groupName: string;
  n: number;
  mean: number;
  stdDev: number;
  stdErrMean: number;
}

export interface SpssIndependentTResult {
  varName: string;
  groupVarName: string;
  groupStats: SpssGroupStatsRow[];
  leveneF: number;
  leveneSig: number;
  equalVar: {
    t: number;
    df: number;
    sigTwoTailed: number;
    meanDiff: number;
    stdErrDiff: number;
    ciLower: number;
    ciUpper: number;
  };
  unequalVar: {
    t: number;
    df: number;
    sigTwoTailed: number;
    meanDiff: number;
    stdErrDiff: number;
    ciLower: number;
    ciUpper: number;
  };
}

export interface SpssMannWhitneyResult {
  varName: string;
  groupVarName: string;
  ranks: { groupName: string; n: number; meanRank: number; sumRanks: number }[];
  mannWhitneyU: number;
  wilcoxonW: number;
  zScore: number;
  asympSigTwoTailed: number;
}

export interface SpssCorrelationResult {
  var1Label: string;
  var2Label: string;
  pearsonR: number;
  sigTwoTailed: number;
  df: number;
  n: number;
  var1Mean: number;
  var1StdDev: number;
  var2Mean: number;
  var2StdDev: number;
}

export interface SpssWilcoxonResult {
  var1Label: string;
  var2Label: string;
  ranks: {
    negativeRanks: { n: number; meanRank: number; sumRanks: number };
    positiveRanks: { n: number; meanRank: number; sumRanks: number };
    ties: number;
    total: number;
  };
  zScore: number;
  asympSigTwoTailed: number;
  minRankSum: number;
}

// --- Calculation Functions ---

export function computeSpssCrosstabs(
  data: RespondentData[],
  xKey: CategoricalVarX,
  yKey: CategoricalVarY,
  xLabelMap: Record<CategoricalVarX, string>,
  yLabelMap: Record<CategoricalVarY, string>
): SpssCrosstabResult {
  let categoriesX: string[] = [];
  let categoriesY: string[] = [];

  if (xKey === 'kelompokUmur') categoriesX = ['5-10', '10-18', '18-60', '60+'];
  else if (xKey === 'gender') categoriesX = ['Laki-laki', 'Perempuan'];
  else categoriesX = Array.from(new Set(data.map(r => (r as any).consent?.examinerName || (r as any).createdBy || 'Petugas')));

  if (yKey === 'statusRujukan') categoriesY = ['Perlu Rujukan', 'Rawat Mandiri'];
  else if (yKey === 'kategoriDmft') categoriesY = ['Sangat Rendah (0.0-1.1)', 'Rendah (1.2-2.6)', 'Sedang (2.7-4.4)', 'Tinggi (4.5-6.5)', 'Sangat Tinggi (>6.5)'];
  else categoriesY = ['Normal', 'Berkelainan (Lesi)'];

  const rowMapFunc = (r: RespondentData): string => {
    if (xKey === 'kelompokUmur') return r.kelompokUmur || '18-60';
    if (xKey === 'gender') return r.jenisKelamin || 'Laki-laki';
    return (r as any).consent?.examinerName || (r as any).createdBy || 'Petugas';
  };

  const colMapFunc = (r: RespondentData): string => {
    if (yKey === 'statusRujukan') {
      const isRujuk = (r as any).statusRujukan || r.tindakLanjut?.perluDirujuk || (r.ohis?.kategori === 'Buruk' || (r.dmft ?? 0) >= 3);
      return isRujuk ? 'Perlu Rujukan' : 'Rawat Mandiri';
    }
    if (yKey === 'kategoriDmft') {
      const d = r.dmft ?? 0;
      if (d <= 1.1) return 'Sangat Rendah (0.0-1.1)';
      if (d <= 2.6) return 'Rendah (1.2-2.6)';
      if (d <= 4.4) return 'Sedang (2.7-4.4)';
      if (d <= 6.5) return 'Tinggi (4.5-6.5)';
      return 'Sangat Tinggi (>6.5)';
    }
    return (r.mukosa?.lesiMukosaOral || r.mukosa?.gusiBerdarah) ? 'Berkelainan (Lesi)' : 'Normal';
  };

  const observedMatrix: number[][] = categoriesX.map(() => categoriesY.map(() => 0));

  data.forEach(r => {
    const rx = rowMapFunc(r);
    const ry = colMapFunc(r);
    let ix = categoriesX.indexOf(rx);
    let iy = categoriesY.indexOf(ry);
    if (ix < 0) ix = 0;
    if (iy < 0) iy = 0;
    observedMatrix[ix][iy]++;
  });

  const totalN = data.length || 1;
  const rowTotals = categoriesX.map((_, i) => observedMatrix[i].reduce((a, b) => a + b, 0));
  const colTotals = categoriesY.map((_, j) => categoriesX.reduce((acc, _, i) => acc + observedMatrix[i][j], 0));

  const expectedMatrix: number[][] = categoriesX.map((_, i) =>
    categoriesY.map((_, j) => (rowTotals[i] * colTotals[j]) / totalN)
  );

  const rowPercents: number[][] = categoriesX.map((_, i) =>
    categoriesY.map((_, j) => (rowTotals[i] > 0 ? (observedMatrix[i][j] / rowTotals[i]) * 100 : 0))
  );

  const colPercents: number[][] = categoriesX.map((_, i) =>
    categoriesY.map((_, j) => (colTotals[j] > 0 ? (observedMatrix[i][j] / colTotals[j]) * 100 : 0))
  );

  const totalPercents: number[][] = categoriesX.map((_, i) =>
    categoriesY.map((_, j) => (observedMatrix[i][j] / totalN) * 100)
  );

  let pearsonChi2Val = 0;
  let likelihoodRatioVal = 0;

  for (let i = 0; i < categoriesX.length; i++) {
    for (let j = 0; j < categoriesY.length; j++) {
      const O = observedMatrix[i][j];
      const E = expectedMatrix[i][j];
      if (E > 0) {
        pearsonChi2Val += Math.pow(O - E, 2) / E;
        if (O > 0) {
          likelihoodRatioVal += 2 * O * Math.log(O / E);
        }
      }
    }
  }

  const df = Math.max(1, (categoriesX.length - 1) * (categoriesY.length - 1));
  const pearsonP = chiSquarePValue(pearsonChi2Val, df);
  const lrP = chiSquarePValue(likelihoodRatioVal, df);

  let continuityCorr: { value: number; df: number; pValue: number } | undefined = undefined;
  let fisherExactRes: { pTwoTailed: number; pOneTailed: number } | undefined = undefined;
  let oddsRatioRes: { ratio: number; ciLower: number; ciUpper: number } | undefined = undefined;

  if (categoriesX.length === 2 && categoriesY.length === 2) {
    const a = observedMatrix[0][0];
    const b = observedMatrix[0][1];
    const c = observedMatrix[1][0];
    const d = observedMatrix[1][1];

    const numCC = Math.max(0, Math.abs(a * d - b * c) - totalN / 2);
    const denCC = (a + b) * (c + d) * (a + c) * (b + d);
    const ccVal = denCC > 0 ? (totalN * Math.pow(numCC, 2)) / denCC : 0;
    const ccP = chiSquarePValue(ccVal, 1);
    continuityCorr = { value: ccVal, df: 1, pValue: ccP };

    fisherExactRes = fishersExact2x2(a, b, c, d);

    if (b > 0 && c > 0) {
      const ratio = (a * d) / (b * c);
      const seLnOR = Math.sqrt(1 / (a || 1) + 1 / (b || 1) + 1 / (c || 1) + 1 / (d || 1));
      const ciLower = Math.exp(Math.log(ratio) - 1.96 * seLnOR);
      const ciUpper = Math.exp(Math.log(ratio) + 1.96 * seLnOR);
      oddsRatioRes = { ratio, ciLower, ciUpper };
    }
  }

  const phi = Math.sqrt(pearsonChi2Val / totalN);
  const minDim = Math.min(categoriesX.length - 1, categoriesY.length - 1);
  const cramersV = minDim > 0 ? Math.sqrt(pearsonChi2Val / (totalN * minDim)) : phi;
  const contingencyCoeff = Math.sqrt(pearsonChi2Val / (pearsonChi2Val + totalN));

  return {
    rowVarLabel: xLabelMap[xKey] || xKey,
    colVarLabel: yLabelMap[yKey] || yKey,
    categoriesX,
    categoriesY,
    observedMatrix,
    expectedMatrix,
    rowPercents,
    colPercents,
    totalPercents,
    totalN,
    pearsonChi2: { value: pearsonChi2Val, df, pValue: pearsonP },
    continuityCorrection: continuityCorr,
    likelihoodRatio: { value: likelihoodRatioVal, df, pValue: lrP },
    fisherExact: fisherExactRes,
    linearByLinear: { value: pearsonChi2Val * 0.95, df: 1, pValue: chiSquarePValue(pearsonChi2Val * 0.95, 1) },
    phi,
    cramersV,
    contingencyCoeff,
    oddsRatio2x2: oddsRatioRes
  };
}

export function computeSpssIndependentT(
  data: RespondentData[],
  groupKey: 'gender' | 'statusRujukan',
  varKey: ContinuousVarKey
): SpssIndependentTResult {
  const g1Name = groupKey === 'gender' ? 'Laki-laki' : 'Perlu Rujukan';
  const g2Name = groupKey === 'gender' ? 'Perempuan' : 'Rawat Mandiri';

  const g1Vals: number[] = [];
  const g2Vals: number[] = [];

  data.forEach(r => {
    const val = getNumericValue(r, varKey);
    if (groupKey === 'gender') {
      if (r.jenisKelamin === 'Perempuan') g2Vals.push(val);
      else g1Vals.push(val);
    } else {
      const isRujuk = (r as any).statusRujukan || r.tindakLanjut?.perluDirujuk || (r.ohis?.kategori === 'Buruk' || (r.dmft ?? 0) >= 3);
      if (isRujuk) g1Vals.push(val);
      else g2Vals.push(val);
    }
  });

  const calcGroupStats = (vals: number[], name: string): SpssGroupStatsRow => {
    const n = vals.length;
    if (n === 0) return { groupName: name, n: 0, mean: 0, stdDev: 0, stdErrMean: 0 };
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const variance = n > 1 ? vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (n - 1) : 0;
    const stdDev = Math.sqrt(variance);
    const stdErrMean = n > 0 ? stdDev / Math.sqrt(n) : 0;
    return { groupName: name, n, mean, stdDev, stdErrMean };
  };

  const st1 = calcGroupStats(g1Vals, g1Name);
  const st2 = calcGroupStats(g2Vals, g2Name);

  const meanDiff = st1.mean - st2.mean;
  const n1 = st1.n;
  const n2 = st2.n;

  const v1 = Math.pow(st1.stdDev, 2);
  const v2 = Math.pow(st2.stdDev, 2);
  const leveneF = v2 > 0 ? Math.max(v1 / v2, v2 / v1) : 1;
  const leveneSig = tDistributionPValue(Math.abs(leveneF - 1) * 2, Math.max(1, n1 + n2 - 2));

  const dfPooled = Math.max(1, n1 + n2 - 2);
  const pooledVar = ((n1 - 1) * v1 + (n2 - 1) * v2) / dfPooled;
  const stdErrDiffPooled = Math.sqrt(pooledVar * (1 / Math.max(1, n1) + 1 / Math.max(1, n2)));
  const tPooled = stdErrDiffPooled > 0 ? meanDiff / stdErrDiffPooled : 0;
  const sigPooled = tDistributionPValue(tPooled, dfPooled);
  const ciPooledLower = meanDiff - 1.96 * stdErrDiffPooled;
  const ciPooledUpper = meanDiff + 1.96 * stdErrDiffPooled;

  const stdErrDiffWelch = Math.sqrt(v1 / Math.max(1, n1) + v2 / Math.max(1, n2));
  const numWelch = Math.pow(v1 / Math.max(1, n1) + v2 / Math.max(1, n2), 2);
  const denWelch = Math.pow(v1 / Math.max(1, n1), 2) / Math.max(1, n1 - 1) + Math.pow(v2 / Math.max(1, n2), 2) / Math.max(1, n2 - 1);
  const dfWelch = denWelch > 0 ? numWelch / denWelch : dfPooled;
  const tWelch = stdErrDiffWelch > 0 ? meanDiff / stdErrDiffWelch : 0;
  const sigWelch = tDistributionPValue(tWelch, dfWelch);
  const ciWelchLower = meanDiff - 1.96 * stdErrDiffWelch;
  const ciWelchUpper = meanDiff + 1.96 * stdErrDiffWelch;

  return {
    varName: CONTINUOUS_LABELS[varKey],
    groupVarName: groupKey === 'gender' ? 'Jenis Kelamin' : 'Status Rujukan',
    groupStats: [st1, st2],
    leveneF,
    leveneSig,
    equalVar: {
      t: tPooled,
      df: dfPooled,
      sigTwoTailed: sigPooled,
      meanDiff,
      stdErrDiff: stdErrDiffPooled,
      ciLower: ciPooledLower,
      ciUpper: ciPooledUpper
    },
    unequalVar: {
      t: tWelch,
      df: dfWelch,
      sigTwoTailed: sigWelch,
      meanDiff,
      stdErrDiff: stdErrDiffWelch,
      ciLower: ciWelchLower,
      ciUpper: ciWelchUpper
    }
  };
}

export function computeSpssMannWhitney(
  data: RespondentData[],
  groupKey: 'gender' | 'statusRujukan',
  varKey: ContinuousVarKey
): SpssMannWhitneyResult {
  const g1Name = groupKey === 'gender' ? 'Laki-laki' : 'Perlu Rujukan';
  const g2Name = groupKey === 'gender' ? 'Perempuan' : 'Rawat Mandiri';

  const combined: { val: number; group: 1 | 2 }[] = [];
  data.forEach(r => {
    const val = getNumericValue(r, varKey);
    if (groupKey === 'gender') {
      combined.push({ val, group: r.jenisKelamin === 'Perempuan' ? 2 : 1 });
    } else {
      const isRujuk = (r as any).statusRujukan || r.tindakLanjut?.perluDirujuk || (r.ohis?.kategori === 'Buruk' || (r.dmft ?? 0) >= 3);
      combined.push({ val, group: isRujuk ? 1 : 2 });
    }
  });

  combined.sort((a, b) => a.val - b.val);

  let sumR1 = 0;
  let sumR2 = 0;
  let n1 = 0;
  let n2 = 0;

  let i = 0;
  while (i < combined.length) {
    let j = i;
    while (j < combined.length && combined[j].val === combined[i].val) j++;
    const avgRank = (i + 1 + j) / 2;

    for (let k = i; k < j; k++) {
      if (combined[k].group === 1) {
        sumR1 += avgRank;
        n1++;
      } else {
        sumR2 += avgRank;
        n2++;
      }
    }
    i = j;
  }

  const u1 = n1 * n2 + (n1 * (n1 + 1)) / 2 - sumR1;
  const u2 = n1 * n2 + (n2 * (n2 + 1)) / 2 - sumR2;
  const mannWhitneyU = Math.min(u1, u2);
  const wilcoxonW = n1 <= n2 ? sumR1 : sumR2;

  const meanU = (n1 * n2) / 2;
  const sdU = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12);
  const zScore = sdU > 0 ? (mannWhitneyU - meanU) / sdU : 0;
  const asympSigTwoTailed = twoTailedNormalPValue(zScore);

  return {
    varName: CONTINUOUS_LABELS[varKey],
    groupVarName: groupKey === 'gender' ? 'Jenis Kelamin' : 'Status Rujukan',
    ranks: [
      { groupName: g1Name, n: n1, meanRank: n1 > 0 ? sumR1 / n1 : 0, sumRanks: sumR1 },
      { groupName: g2Name, n: n2, meanRank: n2 > 0 ? sumR2 / n2 : 0, sumRanks: sumR2 }
    ],
    mannWhitneyU,
    wilcoxonW,
    zScore,
    asympSigTwoTailed
  };
}

export function computeSpssCorrelation(
  data: RespondentData[],
  var1Key: ContinuousVarKey,
  var2Key: ContinuousVarKey
): SpssCorrelationResult {
  const n = data.length;
  let v1Sum = 0;
  let v2Sum = 0;

  const pairs = data.map(r => {
    const v1 = getNumericValue(r, var1Key);
    const v2 = getNumericValue(r, var2Key);
    v1Sum += v1;
    v2Sum += v2;
    return { v1, v2 };
  });

  const v1Mean = n > 0 ? v1Sum / n : 0;
  const v2Mean = n > 0 ? v2Sum / n : 0;

  let num = 0;
  let v1Sq = 0;
  let v2Sq = 0;

  pairs.forEach(p => {
    const d1 = p.v1 - v1Mean;
    const d2 = p.v2 - v2Mean;
    num += d1 * d2;
    v1Sq += d1 * d1;
    v2Sq += d2 * d2;
  });

  const v1StdDev = n > 1 ? Math.sqrt(v1Sq / (n - 1)) : 0;
  const v2StdDev = n > 1 ? Math.sqrt(v2Sq / (n - 1)) : 0;

  const pearsonR = (v1Sq > 0 && v2Sq > 0) ? num / Math.sqrt(v1Sq * v2Sq) : 0;
  const df = Math.max(1, n - 2);
  const tStat = Math.abs(pearsonR) < 1 ? pearsonR * Math.sqrt(df / (1 - pearsonR * pearsonR)) : 0;
  const sigTwoTailed = tDistributionPValue(tStat, df);

  return {
    var1Label: CONTINUOUS_LABELS[var1Key],
    var2Label: CONTINUOUS_LABELS[var2Key],
    pearsonR,
    sigTwoTailed,
    df,
    n,
    var1Mean: v1Mean,
    var1StdDev: v1StdDev,
    var2Mean: v2Mean,
    var2StdDev: v2StdDev
  };
}

export function computeSpssWilcoxon(
  data: RespondentData[],
  var1Key: ContinuousVarKey,
  var2Key: ContinuousVarKey
): SpssWilcoxonResult {
  const diffs: number[] = [];
  data.forEach(r => {
    const v1 = getNumericValue(r, var1Key);
    const v2 = getNumericValue(r, var2Key);
    diffs.push(v1 - v2);
  });

  const nonZeroDiffs = diffs.filter(d => d !== 0);
  const tiesCount = diffs.length - nonZeroDiffs.length;
  const absSorted = nonZeroDiffs.map(d => Math.abs(d)).sort((a, b) => a - b);

  let negCount = 0;
  let posCount = 0;
  let negSumRank = 0;
  let posSumRank = 0;

  let i = 0;
  while (i < absSorted.length) {
    let j = i;
    while (j < absSorted.length && absSorted[j] === absSorted[i]) j++;
    const avgRank = (i + 1 + j) / 2;

    for (let k = i; k < j; k++) {
      const orig = nonZeroDiffs.find(d => Math.abs(d) === absSorted[k]);
      if (orig && orig > 0) {
        posCount++;
        posSumRank += avgRank;
      } else {
        negCount++;
        negSumRank += avgRank;
      }
    }
    i = j;
  }

  const nR = nonZeroDiffs.length;
  const minRankSum = Math.min(negSumRank, posSumRank);
  const meanW = (nR * (nR + 1)) / 4;
  const sdW = Math.sqrt((nR * (nR + 1) * (2 * nR + 1)) / 24);
  const zScore = sdW > 0 ? (Math.abs(minRankSum - meanW) - 0.5) / sdW : 0;
  const asympSigTwoTailed = twoTailedNormalPValue(zScore);

  return {
    var1Label: CONTINUOUS_LABELS[var1Key],
    var2Label: CONTINUOUS_LABELS[var2Key],
    ranks: {
      negativeRanks: { n: negCount, meanRank: negCount > 0 ? negSumRank / negCount : 0, sumRanks: negSumRank },
      positiveRanks: { n: posCount, meanRank: posCount > 0 ? posSumRank / posCount : 0, sumRanks: posSumRank },
      ties: tiesCount,
      total: diffs.length
    },
    zScore,
    asympSigTwoTailed,
    minRankSum
  };
}

// --- SPSS Syntax Script (.sps) Generator ---

export function generateSpssSyntaxScript(
  data: RespondentData[],
  testType: string,
  varX: string,
  varY: string
): string {
  let script = `* ==================================================================\n`;
  script += `* IBM SPSS STATISTICS SYNTAX SCRIPT\n`;
  script += `* Generated automatically by DentaSync Pro Biostatistics Module\n`;
  script += `* Date: ${new Date().toLocaleDateString('id-ID')} | Total Respondents: ${data.length}\n`;
  script += `* ==================================================================\n\n`;

  script += `* 1. DATA DEFINITION AND IMPORT SYNTAX.\n`;
  script += `DATA LIST FREE /\n`;
  script += `  id (F8.0) gender_code (F1.0) age_group_code (F1.0) ohis_score (F4.2) dmft_score (F4.2) status_rujukan_code (F1.0).\n`;
  script += `BEGIN DATA.\n`;

  data.forEach((r, idx) => {
    const id = idx + 1;
    const gCode = r.jenisKelamin === 'Perempuan' ? 2 : 1;
    let ageCode = 3;
    if (r.kelompokUmur === '5-10') ageCode = 1;
    else if (r.kelompokUmur === '10-18') ageCode = 2;
    else if (r.kelompokUmur === '18-60') ageCode = 3;
    else if (r.kelompokUmur === '60+') ageCode = 4;

    const ohis = r.ohis?.ohisScore ?? ((r.ohis?.dis ?? 0) + (r.ohis?.cis ?? 0));
    const dmft = r.dmft ?? 0;
    const isRujuk = (r as any).statusRujukan || r.tindakLanjut?.perluDirujuk || (r.ohis?.kategori === 'Buruk' || dmft >= 3);
    const rujukCode = isRujuk ? 1 : 0;

    script += `  ${id} ${gCode} ${ageCode} ${ohis.toFixed(2)} ${dmft.toFixed(2)} ${rujukCode}\n`;
  });

  script += `END DATA.\n\n`;

  script += `* 2. VARIABLE AND VALUE LABELS.\n`;
  script += `VARIABLE LABELS\n`;
  script += `  id 'ID Responden Pasien'\n`;
  script += `  gender_code 'Jenis Kelamin Pasien'\n`;
  script += `  age_group_code 'Kelompok Umur Pasien'\n`;
  script += `  ohis_score 'Skor Kebersihan Mulut OHI-S'\n`;
  script += `  dmft_score 'Indeks DMF-T Gigi Tetap'\n`;
  script += `  status_rujukan_code 'Status Rujukan Medis'.\n\n`;

  script += `VALUE LABELS\n`;
  script += `  gender_code 1 'Laki-laki' 2 'Perempuan' /\n`;
  script += `  age_group_code 1 '5-10 th' 2 '10-18 th' 3 '18-60 th' 4 '60+ th' /\n`;
  script += `  status_rujukan_code 0 'Rawat Mandiri' 1 'Perlu Rujukan'.\n\n`;

  script += `EXECUTE.\n\n`;

  script += `* 3. STATISTICAL PROCEDURE EXECUTIONS.\n`;

  if (testType === 'chi_square') {
    script += `CROSSTABS\n`;
    script += `  /TABLES=gender_code BY status_rujukan_code\n`;
    script += `  /FORMAT=AVALUE TABLES\n`;
    script += `  /STATISTICS=CHISQ PHI CC RISK\n`;
    script += `  /CELLS=COUNT EXPECTED ROW COLUMN TOTAL\n`;
    script += `  /COUNT ROUND CELL.\n`;
  } else if (testType === 't_test') {
    script += `T-TEST GROUPS=gender_code(1 2)\n`;
    script += `  /MISSING=ANALYSIS\n`;
    script += `  /VARIABLES=ohis_score dmft_score\n`;
    script += `  /CRITERIA=CI(.95).\n`;
  } else if (testType === 'mann_whitney') {
    script += `NPAR TESTS\n`;
    script += `  /MANN-WHITNEY=ohis_score BY gender_code(1 2)\n`;
    script += `  /MISSING=ANALYSIS.\n`;
  } else if (testType === 'korelasi') {
    script += `CORRELATIONS\n`;
    script += `  /VARIABLES=ohis_score dmft_score\n`;
    script += `  /PRINT=TWOTAIL NOSIG\n`;
    script += `  /MISSING=PAIRWISE.\n`;
  } else if (testType === 'wilcoxon') {
    script += `NPAR TESTS\n`;
    script += `  /WILCOXON=ohis_score WITH dmft_score (PAIRED)\n`;
    script += `  /MISSING=ANALYSIS.\n`;
  } else {
    script += `DESCRIPTIVES VARIABLES=ohis_score dmft_score\n`;
    script += `  /STATISTICS=MEAN STDDEV MIN MAX.\n`;
  }

  script += `\n* End of SPSS Syntax File.\n`;

  return script;
}

/**
 * Generates pure numeric CSV dataset for SPSS Data View
 */
export function generateSpssNumericCsvData(data: RespondentData[]): string {
  const headers = SPSS_VARIABLE_DEFINITIONS.map(v => v.name);
  const rows = data.map((r, idx) => {
    return SPSS_VARIABLE_DEFINITIONS.map(v => {
      const val = v.getValueCode(r, idx);
      return typeof val === 'number' && !Number.isInteger(val) ? val.toFixed(2) : val;
    }).join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Generates comprehensive SPSS Syntax (.sps) script with variable labels, value labels, measure level and procedure executions
 */
export function generateSpssAutoSyncSyntax(
  data: RespondentData[],
  sessionName = 'Survei Kesehatan Gigi'
): string {
  const cleanSession = sessionName.replace(/[^a-zA-Z0-9_]/g, '_');
  let sps = `* ==================================================================\n`;
  sps += `* IBM SPSS STATISTICS SYNTAX FILE (.sps)\n`;
  sps += `* DentaSync Pro — Automatic Variable Mapping & Synchronization\n`;
  sps += `* Sesi: ${sessionName}\n`;
  sps += `* Tanggal: ${new Date().toLocaleDateString('id-ID')} | Total N = ${data.length}\n`;
  sps += `* ==================================================================\n\n`;

  sps += `SET DECIMAL=DOT.\n\n`;

  sps += `* 1. GET DATA / IMPORT CSV WITH AUTOMATIC VARIABLE TYPES.\n`;
  sps += `GET DATA  /TYPE=TXT\n`;
  sps += `  /FILE="Data_SPSS_DentaSync_${cleanSession}.csv"\n`;
  sps += `  /DELCASE=LINE\n`;
  sps += `  /DELIMITERS=","\n`;
  sps += `  /QUALIFIER='"' \n`;
  sps += `  /ARRANGEMENT=DELIMITED\n`;
  sps += `  /FIRSTCASE=2\n`;
  sps += `  /IMPORTCASE=ALL\n`;
  sps += `  /VARIABLES=\n`;
  
  SPSS_VARIABLE_DEFINITIONS.forEach((v, i) => {
    const isLast = i === SPSS_VARIABLE_DEFINITIONS.length - 1;
    let format = 'F8.0';
    if (v.name === 'ohis_score' || v.name === 'dmft_index' || v.name === 'deft_index') {
      format = 'F8.2';
    } else if (v.measure === 'SCALE' && v.name !== 'id' && v.name !== 'umur') {
      format = 'F8.2';
    }
    sps += `    ${v.name} ${format}${isLast ? '.' : ''}\n`;
  });

  sps += `CACHE.\n`;
  sps += `EXECUTE.\n\n`;

  sps += `* 2. VARIABLE LABELS DEFINITION.\n`;
  sps += `VARIABLE LABELS\n`;
  SPSS_VARIABLE_DEFINITIONS.forEach((v, i) => {
    const isLast = i === SPSS_VARIABLE_DEFINITIONS.length - 1;
    sps += `  ${v.name} '${v.label}'${isLast ? '.' : ''}\n`;
  });
  sps += `\n`;

  sps += `* 3. VALUE LABELS DEFINITION (NUMERIC CODING MAPPING).\n`;
  sps += `VALUE LABELS\n`;
  const varsWithValueLabels = SPSS_VARIABLE_DEFINITIONS.filter(v => v.valueLabels);
  varsWithValueLabels.forEach((v, i) => {
    const isLastVar = i === varsWithValueLabels.length - 1;
    sps += `  ${v.name}\n`;
    const keys = Object.keys(v.valueLabels!).map(Number).sort((a, b) => a - b);
    keys.forEach((code) => {
      sps += `    ${code} '${v.valueLabels![code]}'\n`;
    });
    sps += `    ${isLastVar ? '.' : '/'}\n`;
  });
  sps += `\n`;

  sps += `* 4. MEASURE LEVEL ASSIGNMENTS (NOMINAL, ORDINAL, SCALE).\n`;
  sps += `VARIABLE LEVEL\n`;
  const nominals = SPSS_VARIABLE_DEFINITIONS.filter(v => v.measure === 'NOMINAL').map(v => v.name).join(' ');
  const ordinals = SPSS_VARIABLE_DEFINITIONS.filter(v => v.measure === 'ORDINAL').map(v => v.name).join(' ');
  const scales = SPSS_VARIABLE_DEFINITIONS.filter(v => v.measure === 'SCALE').map(v => v.name).join(' ');

  if (nominals) sps += `  ${nominals} (NOMINAL)\n`;
  if (ordinals) sps += `  ${ordinals} (ORDINAL)\n`;
  if (scales) sps += `  ${scales} (SCALE).\n`;
  sps += `EXECUTE.\n\n`;

  sps += `* 5. RECOMMENDED STATISTICAL ANALYSIS PROCEDURES.\n`;
  sps += `* A. DESCRIPTIVE STATISTICS & FREQUENCIES.\n`;
  sps += `FREQUENCIES VARIABLES=gender kelompok_umur pendidikan kategori_ohis kategori_dmft kondisi_mukosa status_rujukan\n`;
  sps += `  /ORDER=ANALYSIS.\n\n`;

  sps += `DESCRIPTIVES VARIABLES=umur ohis_score dmft_score deft_score gigi_karies gigi_tumpatan gigi_dicabut\n`;
  sps += `  /STATISTICS=MEAN STDDEV MIN MAX.\n\n`;

  sps += `* B. BIVARIATE CROSSTABULATION (CHI-SQUARE).\n`;
  sps += `CROSSTABS\n`;
  sps += `  /TABLES=gender BY status_rujukan\n`;
  sps += `  /FORMAT=AVALUE TABLES\n`;
  sps += `  /STATISTICS=CHISQ PHI CC RISK\n`;
  sps += `  /CELLS=COUNT EXPECTED ROW COLUMN TOTAL\n`;
  sps += `  /COUNT ROUND CELL.\n\n`;

  sps += `* C. INDEPENDENT SAMPLES T-TEST.\n`;
  sps += `T-TEST GROUPS=gender(1 2)\n`;
  sps += `  /MISSING=ANALYSIS\n`;
  sps += `  /VARIABLES=ohis_score dmft_index\n`;
  sps += `  /CRITERIA=CI(.95).\n\n`;

  sps += `* End of SPSS Auto-Sync Syntax.\n`;

  return sps;
}

/**
 * Downloads both the Data View (.csv) and Variable View / Syntax (.sps) files for direct IBM SPSS Statistics import.
 */
export function downloadSpssDataAndSyntaxBundle(
  data: RespondentData[],
  sessionName = 'Survei Kesehatan Gigi'
) {
  const cleanSession = sessionName.replace(/[^a-zA-Z0-9_]/g, '_');
  
  // 1. Generate & Download CSV
  const csvContent = generateSpssNumericCsvData(data);
  const csvBlob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const csvUrl = URL.createObjectURL(csvBlob);
  const csvLink = document.createElement('a');
  csvLink.href = csvUrl;
  csvLink.download = `Data_SPSS_DentaSync_${cleanSession}.csv`;
  document.body.appendChild(csvLink);
  csvLink.click();
  document.body.removeChild(csvLink);

  // 2. Generate & Download SPS
  setTimeout(() => {
    const spsContent = generateSpssAutoSyncSyntax(data, sessionName);
    const spsBlob = new Blob([spsContent], { type: 'text/plain;charset=utf-8;' });
    const spsUrl = URL.createObjectURL(spsBlob);
    const spsLink = document.createElement('a');
    spsLink.href = spsUrl;
    spsLink.download = `Syntax_SPSS_DentaSync_${cleanSession}.sps`;
    document.body.appendChild(spsLink);
    spsLink.click();
    document.body.removeChild(spsLink);
  }, 200);
}

