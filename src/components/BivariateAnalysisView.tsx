import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, ScatterChart, Scatter, ZAxis, Cell, ComposedChart, Line
} from 'recharts';
import { 
  GitCompare, 
  CheckCircle2, 
  AlertTriangle, 
  FileSpreadsheet, 
  Printer, 
  Filter, 
  Info,
  ClipboardList,
  TrendingUp,
  Sparkles,
  HelpCircle,
  MessageSquareQuote,
  Check,
  Play,
  Copy,
  Activity,
  FileText,
  BarChart2,
  Layers,
  Search,
  CheckSquare,
  Zap,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Award,
  PieChart
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import * as XLSX from 'xlsx';
import { 
  calculateDescriptiveStats, 
  shapiroWilkTest, 
  kolmogorovSmirnovTest, 
  calculateHistogramAndBellCurve, 
  calculateQQPlotPoints,
  NormalityTestResult,
  DescriptiveStats
} from '../lib/normalityEngine';

interface BivariateAnalysisViewProps {
  respondents: RespondentData[];
  currentUser?: UserProfile | null;
  currentSessionName?: string;
}

export type StatisticalTestType = 
  | 'auto'
  | 'chi_square' 
  | 'normalitas' 
  | 't_test' 
  | 'wilcoxon' 
  | 'mann_whitney' 
  | 'korelasi';

export type CategoricalVarX = 'kelompokUmur' | 'gender' | 'petugas';
export type CategoricalVarY = 'statusRujukan' | 'kategoriDmft' | 'kondisiMukosa';
export type ContinuousVarKey = 'ohisScore' | 'dmft' | 'deft' | 'gigiTetapKaries' | 'gigiTetapTumpatan' | 'gigiTetapDicabut' | 'umur';

// --- Lanczos Log Gamma and Distribution Functions ---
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

function tDistributionPValue(t: number, df: number): number {
  if (df <= 0) return 1;
  const absT = Math.abs(t);
  const z = absT * Math.sqrt(1 - 1 / (4 * df)) / Math.sqrt(1 + absT * absT / (2 * df));
  return twoTailedNormalPValue(z);
}

// Extract numerical metrics safely from RespondentData
function getNumericValue(r: RespondentData, varKey: ContinuousVarKey): number {
  if (varKey === 'dmft') return r.dmft ?? 0;
  if (varKey === 'deft') return r.deft ?? 0;
  if (varKey === 'ohisScore') {
    return r.ohis?.ohisScore ?? ((r.ohis?.dis ?? 0) + (r.ohis?.cis ?? 0));
  }
  if (varKey === 'gigiTetapKaries') return r.gigiTetap?.karies ?? 0;
  if (varKey === 'gigiTetapTumpatan') return r.gigiTetap?.tumpatanTanpaKaries ?? 0;
  if (varKey === 'gigiTetapDicabut') return r.gigiTetap?.dicabutKaries ?? 0;
  if (varKey === 'umur') {
    if (typeof r.umur === 'number' && r.umur > 0) return r.umur;
    if (r.kelompokUmur === '5-10') return 8;
    if (r.kelompokUmur === '10-18') return 14;
    if (r.kelompokUmur === '18-60') return 35;
    if (r.kelompokUmur === '60+') return 65;
    return 25;
  }
  return 0;
}

// Labels dictionary
const CONTINUOUS_LABELS: Record<ContinuousVarKey, string> = {
  ohisScore: 'Skor Kebersihan Mulut OHI-S (0.0 - 6.0)',
  dmft: 'Indeks DMF-T Gigi Tetap (Karies/Hilang/Tambal)',
  deft: 'Indeks def-t Gigi Sulung (Karies/Cabut/Tambal)',
  gigiTetapKaries: 'Jumlah Gigi Berlubang (D - Decay)',
  gigiTetapTumpatan: 'Jumlah Gigi Ditambal (F - Filling)',
  gigiTetapDicabut: 'Jumlah Gigi Dicabut (M - Missing)',
  umur: 'Umur Pasien (Tahun)'
};

const CATEGORICAL_X_LABELS: Record<CategoricalVarX, string> = {
  kelompokUmur: 'Kelompok Umur Pasien',
  gender: 'Jenis Kelamin (Gender)',
  petugas: 'Petugas / Surveyor Pemeriksa'
};

const CATEGORICAL_Y_LABELS: Record<CategoricalVarY, string> = {
  statusRujukan: 'Status Rujukan (Perlu Rujuk vs Mandiri)',
  kategoriDmft: 'Kategori Keparahan DMF-T',
  kondisiMukosa: 'Kondisi Mukosa Oral (Berdarah/Lesi vs Normal)'
};

export default function BivariateAnalysisView({ 
  respondents, 
  currentUser,
  currentSessionName = 'Stan Pemeriksaan Gigi'
}: BivariateAnalysisViewProps) {
  // Test selection state (defaults to 'auto' smart decision)
  const [selectedTest, setSelectedTest] = useState<StatisticalTestType>('auto');
  
  // Variable selections
  const [varXCat, setVarXCat] = useState<CategoricalVarX>('kelompokUmur');
  const [varYCat, setVarYCat] = useState<CategoricalVarY>('statusRujukan');
  const [contVar1, setContVar1] = useState<ContinuousVarKey>('ohisScore');
  const [contVar2, setContVar2] = useState<ContinuousVarKey>('dmft');
  const [binaryGroupVar, setBinaryGroupVar] = useState<'gender' | 'statusRujukan'>('gender');
  
  // Data Filters
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [ageFilter, setAgeFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('');

  // UI state
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  
  // Collapsible Normality Accordion state
  const [showNormalityDetails, setShowNormalityDetails] = useState<boolean>(false);
  const [normalityChartTab, setNormalityChartTab] = useState<'histogram' | 'qqplot'>('histogram');

  // Qualitative Feedback entries state
  const [showQuestionnaireModal, setShowQuestionnaireModal] = useState<boolean>(false);
  const [customSubjectiveFeedback, setCustomSubjectiveFeedback] = useState<Array<{
    respondentName: string;
    varXCategory: string;
    varYCategory: string;
    complaintText: string;
    perceivedBarrier: string;
    oralHygieneHabit: string;
  }>>([
    {
      respondentName: 'Ahmad Supriadi (45 thn)',
      varXCategory: '18-60',
      varYCategory: 'Perlu Rujukan',
      complaintText: 'Gigi geraham bawah ngilu hebat kalau minum es dan sering berdarah pas sikat gigi.',
      perceivedBarrier: 'Takut didera rasa sakit saat tindakan & terbentur jam kerja harian.',
      oralHygieneHabit: 'Menyikat gigi 1x sehari hanya saat mandi pagi saja.'
    },
    {
      respondentName: 'Siti Rahmawati (12 thn)',
      varXCategory: '10-18',
      varYCategory: 'Tinggi (≥ 5)',
      complaintText: 'Sering sakit gigi malam hari sampai tidak bisa tidur dan tidak bisa konsentrasi sekolah.',
      perceivedBarrier: 'Takut pada suara mesin bor dokter gigi dan tidak berani bilang ke orang tua.',
      oralHygieneHabit: 'Suka makan permen dan cokelat sebelum tidur tanpa sikat gigi.'
    },
    {
      respondentName: 'Budi Santoso (62 thn)',
      varXCategory: '60+',
      varYCategory: 'Perlu Rujukan',
      complaintText: 'Banyak gigi ompong dan gusi sering bengkak, susah mengunyah makanan keras.',
      perceivedBarrier: 'Menganggap gigi ompong dan sakit pada lansia adalah hal wajar karena faktor usia.',
      oralHygieneHabit: 'Menggunakan kain atau kawat pembersih tradisional saat gusi gatal.'
    },
    {
      respondentName: 'Dewi Lestari (28 thn)',
      varXCategory: '18-60',
      varYCategory: 'Rawat Mandiri / Tidak Rujuk',
      complaintText: 'Tidak ada keluhan rasa sakit yang berat, hanya ingin pembersihan rutin.',
      perceivedBarrier: 'Tidak ada kendala, rutin periksa ke puskesmas terdekat.',
      oralHygieneHabit: 'Menyikat gigi 2x sehari (pagi setelah makan & malam sebelum tidur) pakai pasta fluoride.'
    }
  ]);

  // Modal input state for new qualitative entry
  const [newFeedbackName, setNewFeedbackName] = useState('');
  const [newFeedbackGroupX, setNewFeedbackGroupX] = useState('18-60');
  const [newFeedbackComplaint, setNewFeedbackComplaint] = useState('');
  const [newFeedbackBarrier, setNewFeedbackBarrier] = useState('');
  const [newFeedbackHabit, setNewFeedbackHabit] = useState('');

  // 1. Filtered Data
  const filteredRespondents = useMemo(() => {
    return respondents.filter(r => {
      if (genderFilter !== 'all' && r.jenisKelamin !== genderFilter) return false;
      if (ageFilter !== 'all' && r.kelompokUmur !== ageFilter) return false;
      if (locationFilter.trim() && r.alamat) {
        if (!r.alamat.toLowerCase().includes(locationFilter.toLowerCase().trim())) return false;
      }
      return true;
    });
  }, [respondents, genderFilter, ageFilter, locationFilter]);

  // Handle Run Analysis Button Click
  const handleRunAnalysis = () => {
    setIsExecuting(true);
    setTimeout(() => {
      setIsExecuting(false);
      const el = document.getElementById('analysis-bento-results');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 350);
  };

  // Helper getters for X and Y categorical values
  const getXCategory = (r: RespondentData, vX: CategoricalVarX): string => {
    if (vX === 'kelompokUmur') return r.kelompokUmur || 'Lainnya';
    if (vX === 'gender') return r.jenisKelamin || 'Tidak Teridentifikasi';
    if (vX === 'petugas') {
      const examiner = r.consent?.examinerName || r.createdBy || 'Petugas Umum';
      return examiner.replace(/^drg\.\s*/i, 'drg. ');
    }
    return 'Lainnya';
  };

  const getYCategory = (r: RespondentData, vY: CategoricalVarY): string => {
    if (vY === 'statusRujukan') {
      return r.tindakLanjut?.perluDirujuk ? 'Perlu Rujukan' : 'Rawat Mandiri / Tidak Rujuk';
    }
    if (vY === 'kategoriDmft') {
      const score = r.dmft ?? 0;
      if (score <= 2) return 'Rendah (0 - 2)';
      if (score <= 4) return 'Sedang (3 - 4)';
      return 'Tinggi (≥ 5)';
    }
    if (vY === 'kondisiMukosa') {
      const hasIssue = r.mukosa?.gusiBerdarah || r.mukosa?.lesiMukosaOral;
      return hasIssue ? 'Berkelainan (Berdarah/Lesi)' : 'Normal / Sehat';
    }
    return 'Lainnya';
  };

  // -------------------------------------------------------------
  // NORMALITY TESTING COMPUTATION FOR SELECTED CONTINUOUS VARIABLE
  // -------------------------------------------------------------
  const normalityData = useMemo(() => {
    const rawValues = filteredRespondents.map(r => getNumericValue(r, contVar1));
    const desc = calculateDescriptiveStats(rawValues);
    const swResult = shapiroWilkTest(rawValues, 0.05);
    const ksResult = kolmogorovSmirnovTest(rawValues, 0.05);
    const histogramBins = calculateHistogramAndBellCurve(rawValues, 8);
    const qqPoints = calculateQQPlotPoints(rawValues, filteredRespondents.map(r => r.nama));

    // Determine auto-normality: SW for N<=50, KS for N>50
    const activeTest = rawValues.length <= 50 ? swResult : ksResult;

    return {
      rawValues,
      desc,
      swResult,
      ksResult,
      activeTest,
      histogramBins,
      qqPoints
    };
  }, [filteredRespondents, contVar1]);

  // -------------------------------------------------------------
  // AUTOMATIC OR MANUAL STATISTICAL TEST DETERMINATION ENGINE
  // -------------------------------------------------------------
  const effectiveTest = useMemo<StatisticalTestType>(() => {
    if (selectedTest !== 'auto') return selectedTest;

    // Smart Auto Selection:
    // 1) If testing binary group vs continuous variable (t-Test vs Mann-Whitney U)
    //    We check Normality of the continuous variable:
    const isNormal = normalityData.activeTest.isNormal;
    return isNormal ? 't_test' : 'mann_whitney';
  }, [selectedTest, normalityData]);

  // Rationale explanation for smart decision banner
  const autoDecisionRationale = useMemo(() => {
    if (selectedTest === 'auto') {
      const isNormal = normalityData.activeTest.isNormal;
      const testName = normalityData.activeTest.testName;
      const pVal = normalityData.activeTest.pValue.toFixed(3);
      if (effectiveTest === 't_test') {
        return `⚡ Rekomendasi Otomatis: Uji Normalitas (${testName}) menghasilkan p = ${pVal} > 0.05 (Data Berdistribusi Normal). Oleh karena syarat parametrik terpenuhi, sistem mengeksekusi Uji Independent t-Test.`;
      } else {
        return `⚡ Rekomendasi Otomatis: Uji Normalitas (${testName}) menghasilkan p = ${pVal} ≤ 0.05 (Data Tidak Normal). Oleh karena itu, sistem mengeksekusi Uji Non-Parametrik Mann-Whitney U.`;
      }
    }
    return null;
  }, [selectedTest, effectiveTest, normalityData]);

  // -------------------------------------------------------------
  // STATISTICAL COMPUTATION ENGINE FOR ACTIVE TEST
  // -------------------------------------------------------------
  const analysisOutput = useMemo(() => {
    const N = filteredRespondents.length;
    const testToRun = effectiveTest;

    // --- TEST 1: CHI-SQUARE ---
    if (testToRun === 'chi_square') {
      if (N === 0) {
        return {
          title: 'Uji Chi-Square (χ²)',
          decisionHeadline: 'Data belum cukup untuk analisis Chi-Square',
          isSignificant: false,
          pValText: 'N/A',
          chi2: 0,
          df: 0,
          sampleN: 0,
          effectSizeText: 'N/A',
          narrative: 'Silakan pilih saringan data lain atau tambahkan responden untuk menjalankan Uji Chi-Square.',
          chartData: [],
          yCategories: []
        };
      }

      const xSet = new Set<string>();
      const ySet = new Set<string>();
      filteredRespondents.forEach(r => {
        xSet.add(getXCategory(r, varXCat));
        ySet.add(getYCategory(r, varYCat));
      });

      const xCats = Array.from(xSet).sort();
      const yCats = Array.from(ySet).sort();

      const matrix: Record<string, Record<string, number>> = {};
      const rowTotals: Record<string, number> = {};
      const colTotals: Record<string, number> = {};

      xCats.forEach(x => {
        matrix[x] = {};
        rowTotals[x] = 0;
        yCats.forEach(y => {
          matrix[x][y] = 0;
          if (!colTotals[y]) colTotals[y] = 0;
        });
      });

      filteredRespondents.forEach(r => {
        const xVal = getXCategory(r, varXCat);
        const yVal = getYCategory(r, varYCat);
        if (matrix[xVal] && matrix[xVal][yVal] !== undefined) {
          matrix[xVal][yVal] += 1;
          rowTotals[xVal] += 1;
          colTotals[yVal] += 1;
        }
      });

      let chi2 = 0;
      xCats.forEach(x => {
        const rTot = rowTotals[x];
        yCats.forEach(y => {
          const expected = (rTot * colTotals[y]) / N;
          const obs = matrix[x][y];
          if (expected > 0) {
            const diff = obs - expected;
            chi2 += (diff * diff) / expected;
          }
        });
      });

      const activeRows = xCats.filter(x => rowTotals[x] > 0).length;
      const activeCols = yCats.filter(y => colTotals[y] > 0).length;
      const df = Math.max(1, (activeRows - 1) * (activeCols - 1));
      const pVal = chiSquarePValue(chi2, df);
      const isSig = pVal < 0.05;

      const minDim = Math.min(activeRows - 1, activeCols - 1) || 1;
      const cramersV = Math.sqrt(chi2 / (N * minDim));
      let effectStr = 'Sangat Lemah';
      if (cramersV >= 0.5) effectStr = 'Sangat Kuat';
      else if (cramersV >= 0.3) effectStr = 'Sedang - Kuat';
      else if (cramersV >= 0.1) effectStr = 'Lemah';

      const chartData = xCats.map(x => {
        const item: Record<string, any> = { categoryX: x };
        const rTot = rowTotals[x] || 1;
        yCats.forEach(y => {
          const cnt = matrix[x][y];
          item[y] = cnt;
          item[`${y}_percent`] = Number(((cnt / rTot) * 100).toFixed(1));
        });
        return item;
      });

      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);
      const decisionHeadline = isSig 
        ? `Terdapat Hubungan Signifikan antara ${CATEGORICAL_X_LABELS[varXCat]} dan ${CATEGORICAL_Y_LABELS[varYCat]} (p = ${pValFormatted} < 0.05)`
        : `Tidak Terdapat Hubungan Signifikan antara ${CATEGORICAL_X_LABELS[varXCat]} dan ${CATEGORICAL_Y_LABELS[varYCat]} (p = ${pValFormatted} ≥ 0.05)`;

      const narrative = `Berdasarkan pengujian statistik Uji Chi-Square (χ²) antara ${CATEGORICAL_X_LABELS[varXCat]} dan ${CATEGORICAL_Y_LABELS[varYCat]} pada sampel sebanyak N = ${N} responden, diperoleh nilai statistik Chi-Square χ² = ${chi2.toFixed(3)}, derajat kebebasan (df) = ${df}, dengan p-value = ${pValFormatted}. Oleh karena p-value ${isSig ? '< 0.05' : '≥ 0.05'}, maka hipotesis nol (H0) ${isSig ? 'ditolak' : 'diterima'}. Dengan demikian, ${isSig ? 'dapat disimpulkan bahwa terdapat hubungan yang signifikan secara statistik' : 'dapat disimpulkan bahwa tidak terdapat hubungan yang signifikan secara statistik'} antara ${CATEGORICAL_X_LABELS[varXCat]} dengan ${CATEGORICAL_Y_LABELS[varYCat]}. Nilai koefisien Cramér's V sebesar ${cramersV.toFixed(3)} menunjukkan tingkat asosiasi/ukuran efek berkatagori ${effectStr}.`;

      return {
        title: 'Uji Chi-Square (χ²)',
        decisionHeadline,
        isSignificant: isSig,
        pValText: pValFormatted,
        testStatLabel: 'Nilai Chi-Square (χ²)',
        testStatVal: chi2.toFixed(3),
        df,
        sampleN: N,
        effectSizeText: `${effectStr} (V = ${cramersV.toFixed(3)})`,
        narrative,
        chartData,
        yCategories: yCats
      };
    }

    // --- TEST 2: UJI NORMALITAS DATA ---
    if (testToRun === 'normalitas') {
      const values = filteredRespondents.map(r => getNumericValue(r, contVar1));
      if (values.length < 3) {
        return {
          title: 'Uji Normalitas Data',
          decisionHeadline: 'Jumlah sampel kurang dari minimum (N < 3)',
          isSignificant: false,
          pValText: 'N/A',
          testStatLabel: 'Z-Score Skewness',
          testStatVal: '0.00',
          df: 0,
          sampleN: values.length,
          effectSizeText: 'N/A',
          narrative: 'Uji normalitas membutuhkan setidaknya 3 sampel data kontinu.',
          chartData: []
        };
      }

      const isNormal = normalityData.activeTest.isNormal;
      const pVal = normalityData.activeTest.pValue;
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      const decisionHeadline = isNormal 
        ? `Data Berdistribusi Normal (p = ${pValFormatted} > 0.05) - Syarat Parametrik Terpenuhi`
        : `Data Tidak Berdistribusi Normal (p = ${pValFormatted} ≤ 0.05) - Direkomendasikan Uji Non-Parametrik`;

      const narrative = `Hasil Uji Normalitas (${normalityData.activeTest.testName}) pada variabel ${CONTINUOUS_LABELS[contVar1]} dengan sampel N = ${N} menunjukkan nilai Mean = ${normalityData.desc.mean}, SD = ${normalityData.desc.sd}, dan Skewness = ${normalityData.desc.skewness}. Diperoleh p-value = ${pValFormatted}. Karena p-value ${isNormal ? '> 0.05' : '≤ 0.05'}, hipotesis normalitas ${isNormal ? 'diterima' : 'ditolak'}. Artinya, data ${isNormal ? 'berdistribusi normal secara signifikan' : 'tidak berdistribusi normal'}, sehingga pengujian hipotesis lanjutan ${isNormal ? 'cocok menggunakan Uji Parametrik (seperti t-Test atau Pearson Correlation)' : 'sebaiknya menggunakan Uji Non-Parametrik (seperti Mann-Whitney U, Wilcoxon, atau Spearman Correlation)'}.`;

      return {
        title: `Uji Normalitas (${normalityData.activeTest.testName})`,
        decisionHeadline,
        isSignificant: isNormal,
        pValText: pValFormatted,
        testStatLabel: `${normalityData.activeTest.statisticName}-Statistik`,
        testStatVal: normalityData.activeTest.statisticValue.toFixed(3),
        df: N - 1,
        sampleN: N,
        effectSizeText: `Mean: ${normalityData.desc.mean} | SD: ${normalityData.desc.sd}`,
        narrative,
        chartData: normalityData.histogramBins
      };
    }

    // --- TEST 3: INDEPENDENT t-TEST ---
    if (testToRun === 't_test') {
      const grp1Vals: number[] = [];
      const grp2Vals: number[] = [];

      filteredRespondents.forEach(r => {
        const val = getNumericValue(r, contVar1);
        if (binaryGroupVar === 'gender') {
          if (r.jenisKelamin === 'Laki-laki') grp1Vals.push(val);
          else if (r.jenisKelamin === 'Perempuan') grp2Vals.push(val);
        } else {
          if (r.tindakLanjut?.perluDirujuk) grp1Vals.push(val);
          else grp2Vals.push(val);
        }
      });

      const n1 = grp1Vals.length;
      const n2 = grp2Vals.length;

      if (n1 < 2 || n2 < 2) {
        return {
          title: 'Uji t-Test Independen',
          decisionHeadline: 'Jumlah sampel pada salah satu kelompok kurang dari 2',
          isSignificant: false,
          pValText: 'N/A',
          testStatLabel: 'Nilai t-Statistik',
          testStatVal: '0.00',
          df: 0,
          sampleN: N,
          effectSizeText: 'N/A',
          narrative: 'Minimal 2 sampel di setiap kelompok diperlukan untuk Independent Sample t-Test.',
          chartData: []
        };
      }

      const m1 = grp1Vals.reduce((a, b) => a + b, 0) / n1;
      const m2 = grp2Vals.reduce((a, b) => a + b, 0) / n2;

      const var1 = grp1Vals.reduce((a, b) => a + Math.pow(b - m1, 2), 0) / (n1 - 1);
      const var2 = grp2Vals.reduce((a, b) => a + Math.pow(b - m2, 2), 0) / (n2 - 1);

      const sd1 = Math.sqrt(var1);
      const sd2 = Math.sqrt(var2);

      const pooledVar = ((n1 - 1) * var1 + (n2 - 1) * var2) / (n1 + n2 - 2 || 1);
      const pooledSd = Math.sqrt(pooledVar);

      const seDiff = pooledSd * Math.sqrt(1 / n1 + 1 / n2);
      const tStat = seDiff > 0 ? (m1 - m2) / seDiff : 0;
      const df = n1 + n2 - 2;
      const pVal = tDistributionPValue(tStat, df);
      const isSig = pVal < 0.05;
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      const g1Label = binaryGroupVar === 'gender' ? 'Laki-laki' : 'Perlu Rujukan';
      const g2Label = binaryGroupVar === 'gender' ? 'Perempuan' : 'Rawat Mandiri';

      const decisionHeadline = isSig 
        ? `Terdapat Perbedaan Rata-rata Signifikan antara Kelompok ${g1Label} vs ${g2Label} (p = ${pValFormatted} < 0.05)`
        : `Tidak Terdapat Perbedaan Rata-rata Signifikan antara Kelompok ${g1Label} vs ${g2Label} (p = ${pValFormatted} ≥ 0.05)`;

      const chartData = [
        { Kelompok: g1Label, Mean: Number(m1.toFixed(2)), SD: Number(sd1.toFixed(2)) },
        { Kelompok: g2Label, Mean: Number(m2.toFixed(2)), SD: Number(sd2.toFixed(2)) }
      ];

      const narrative = `Berdasarkan Uji Independent Sample t-Test pada variabel ${CONTINUOUS_LABELS[contVar1]} antara kelompok ${g1Label} (n = ${n1}, Mean = ${m1.toFixed(2)} ± ${sd1.toFixed(2)}) dan kelompok ${g2Label} (n = ${n2}, Mean = ${m2.toFixed(2)} ± ${sd2.toFixed(2)}), diperoleh nilai t-hitung = ${tStat.toFixed(3)}, df = ${df}, dan p-value = ${pValFormatted}. Oleh karena p-value ${isSig ? '< 0.05' : '≥ 0.05'}, maka ${isSig ? 'terdapat perbedaan rata-rata yang signifikan secara statistik' : 'tidak terdapat perbedaan rata-rata yang signifikan'} antara kedua kelompok tersebut. Selisih rata-rata (mean difference) sebesar ${(m1 - m2).toFixed(2)}.`;

      return {
        title: 'Uji t-Test Independen',
        decisionHeadline,
        isSignificant: isSig,
        pValText: pValFormatted,
        testStatLabel: 'Nilai t-Hitung',
        testStatVal: tStat.toFixed(3),
        df,
        sampleN: N,
        effectSizeText: `Diff: ${(m1 - m2).toFixed(2)}`,
        narrative,
        chartData
      };
    }

    // --- TEST 4: MANN-WHITNEY U TEST ---
    if (testToRun === 'mann_whitney') {
      const g1: number[] = [];
      const g2: number[] = [];

      filteredRespondents.forEach(r => {
        const val = getNumericValue(r, contVar1);
        if (binaryGroupVar === 'gender') {
          if (r.jenisKelamin === 'Laki-laki') g1.push(val);
          else if (r.jenisKelamin === 'Perempuan') g2.push(val);
        } else {
          if (r.tindakLanjut?.perluDirujuk) g1.push(val);
          else g2.push(val);
        }
      });

      const n1 = g1.length;
      const n2 = g2.length;

      if (n1 < 2 || n2 < 2) {
        return {
          title: 'Uji Mann-Whitney U',
          decisionHeadline: 'Jumlah sampel pada salah satu kelompok kurang dari 2',
          isSignificant: false,
          pValText: 'N/A',
          testStatLabel: 'Nilai U-Statistik',
          testStatVal: '0.00',
          df: 0,
          sampleN: N,
          effectSizeText: 'N/A',
          narrative: 'Minimal 2 sampel di setiap kelompok diperlukan untuk Uji Mann-Whitney U.',
          chartData: []
        };
      }

      const getMedian = (arr: number[]) => {
        const sorted = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      };

      const med1 = getMedian(g1);
      const med2 = getMedian(g2);

      const combined = [
        ...g1.map(v => ({ val: v, group: 1 })),
        ...g2.map(v => ({ val: v, group: 2 }))
      ].sort((a, b) => a.val - b.val);

      let r1 = 0;
      let i = 0;
      while (i < combined.length) {
        let j = i;
        while (j < combined.length && combined[j].val === combined[i].val) j++;
        const avgRank = (i + 1 + j) / 2;
        for (let k = i; k < j; k++) {
          if (combined[k].group === 1) r1 += avgRank;
        }
        i = j;
      }

      const u1 = n1 * n2 + (n1 * (n1 + 1)) / 2 - r1;
      const u2 = n1 * n2 - u1;
      const uStat = Math.min(u1, u2);

      const meanU = (n1 * n2) / 2;
      const sdU = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12);
      const zStat = sdU > 0 ? (uStat - meanU) / sdU : 0;
      const pVal = twoTailedNormalPValue(zStat);
      const isSig = pVal < 0.05;
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      const g1Label = binaryGroupVar === 'gender' ? 'Laki-laki' : 'Perlu Rujukan';
      const g2Label = binaryGroupVar === 'gender' ? 'Perempuan' : 'Rawat Mandiri';

      const decisionHeadline = isSig 
        ? `Terdapat Perbedaan Median Signifikan antara Kelompok ${g1Label} vs ${g2Label} (p = ${pValFormatted} < 0.05)`
        : `Tidak Terdapat Perbedaan Median Signifikan antara Kelompok ${g1Label} vs ${g2Label} (p = ${pValFormatted} ≥ 0.05)`;

      const chartData = [
        { Kelompok: g1Label, Median: Number(med1.toFixed(2)) },
        { Kelompok: g2Label, Median: Number(med2.toFixed(2)) }
      ];

      const narrative = `Berdasarkan Uji Non-Parametrik Mann-Whitney U pada variabel ${CONTINUOUS_LABELS[contVar1]} antara kelompok ${g1Label} (n = ${n1}, Median = ${med1.toFixed(2)}) dan kelompok ${g2Label} (n = ${n2}, Median = ${med2.toFixed(2)}), diperoleh nilai U = ${uStat.toFixed(1)}, Z-score = ${zStat.toFixed(3)}, dan p-value = ${pValFormatted}. Karena p-value ${isSig ? '< 0.05' : '≥ 0.05'}, disimpulkan bahwa ${isSig ? 'terdapat perbedaan distribusi median yang signifikan secara statistik' : 'tidak terdapat perbedaan median yang signifikan'} antara kedua kelompok tersebut.`;

      return {
        title: 'Uji Mann-Whitney U',
        decisionHeadline,
        isSignificant: isSig,
        pValText: pValFormatted,
        testStatLabel: 'Nilai U-Statistik',
        testStatVal: uStat.toFixed(1),
        df: N,
        sampleN: N,
        effectSizeText: `Med 1: ${med1.toFixed(2)} | Med 2: ${med2.toFixed(2)}`,
        narrative,
        chartData
      };
    }

    // --- TEST 5: WILCOXON SIGNED-RANK TEST ---
    if (testToRun === 'wilcoxon') {
      const diffs: number[] = [];
      filteredRespondents.forEach(r => {
        const v1 = getNumericValue(r, contVar1);
        const v2 = getNumericValue(r, contVar2);
        const d = v1 - v2;
        if (d !== 0) diffs.push(d);
      });

      const nR = diffs.length;
      if (nR < 3) {
        return {
          title: 'Uji Wilcoxon Signed-Rank',
          decisionHeadline: 'Jumlah pasangan beda sampel terlalu sedikit (N < 3)',
          isSignificant: false,
          pValText: 'N/A',
          testStatLabel: 'Nilai W-Statistik',
          testStatVal: '0.00',
          df: 0,
          sampleN: N,
          effectSizeText: 'N/A',
          narrative: 'Diperlukan setidaknya 3 pasangan data dengan nilai selisih tidak nol.',
          chartData: []
        };
      }

      const absDiffs = diffs.map(d => Math.abs(d)).sort((a, b) => a - b);
      let posRankSum = 0;
      let negRankSum = 0;

      let i = 0;
      while (i < absDiffs.length) {
        let j = i;
        while (j < absDiffs.length && absDiffs[j] === absDiffs[i]) j++;
        const avgRank = (i + 1 + j) / 2;

        for (let k = i; k < j; k++) {
          const matchVal = absDiffs[k];
          const origDiff = diffs.find(d => Math.abs(d) === matchVal);
          if (origDiff && origDiff > 0) posRankSum += avgRank;
          else negRankSum += avgRank;
        }
        i = j;
      }

      const wStat = Math.min(posRankSum, negRankSum);
      const meanW = (nR * (nR + 1)) / 4;
      const sdW = Math.sqrt((nR * (nR + 1) * (2 * nR + 1)) / 24);
      const zStat = sdW > 0 ? (Math.abs(wStat - meanW) - 0.5) / sdW : 0;
      const pVal = twoTailedNormalPValue(zStat);
      const isSig = pVal < 0.05;
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      const decisionHeadline = isSig 
        ? `Terdapat Perbedaan Berpasangan Signifikan antara ${CONTINUOUS_LABELS[contVar1]} dan ${CONTINUOUS_LABELS[contVar2]} (p = ${pValFormatted} < 0.05)`
        : `Tidak Terdapat Perbedaan Berpasangan Signifikan (p = ${pValFormatted} ≥ 0.05)`;

      const chartData = [
        { Pasangan: CONTINUOUS_LABELS[contVar1].split(' ')[0], RankSum: Number(posRankSum.toFixed(1)) },
        { Pasangan: CONTINUOUS_LABELS[contVar2].split(' ')[0], RankSum: Number(negRankSum.toFixed(1)) }
      ];

      const narrative = `Berdasarkan Uji Wilcoxon Signed-Rank Test untuk membandingkan pengukuran berpasangan antara ${CONTINUOUS_LABELS[contVar1]} dan ${CONTINUOUS_LABELS[contVar2]} pada N = ${nR} pasangan data, diperoleh nilai statistik W = ${wStat.toFixed(1)}, Z-score = ${zStat.toFixed(3)}, dan p-value = ${pValFormatted}. Oleh karena p-value ${isSig ? '< 0.05' : '≥ 0.05'}, disimpulkan bahwa ${isSig ? 'terdapat perbedaan perubahan berpasangan yang signifikan secara statistik' : 'tidak terdapat perbedaan perubahan berpasangan yang signifikan'}. Jumlah ranking positif (W+) = ${posRankSum.toFixed(1)} dan ranking negatif (W-) = ${negRankSum.toFixed(1)}.`;

      return {
        title: 'Uji Wilcoxon Signed-Rank',
        decisionHeadline,
        isSignificant: isSig,
        pValText: pValFormatted,
        testStatLabel: 'Nilai W-Statistik',
        testStatVal: wStat.toFixed(1),
        df: nR,
        sampleN: N,
        effectSizeText: `W+ : ${posRankSum.toFixed(1)} | W- : ${negRankSum.toFixed(1)}`,
        narrative,
        chartData
      };
    }

    // --- TEST 6: PEARSON / SPEARMAN CORRELATION ---
    if (testToRun === 'korelasi') {
      const pairs: { x: number; y: number }[] = [];
      filteredRespondents.forEach(r => {
        pairs.push({
          x: getNumericValue(r, contVar1),
          y: getNumericValue(r, contVar2)
        });
      });

      if (N < 3) {
        return {
          title: 'Uji Korelasi Pearson',
          decisionHeadline: 'Jumlah sampel kurang dari 3',
          isSignificant: false,
          pValText: 'N/A',
          testStatLabel: 'Koefisien (r)',
          testStatVal: '0.00',
          df: 0,
          sampleN: N,
          effectSizeText: 'N/A',
          narrative: 'Minimal 3 pasang data diperlukan untuk Uji Korelasi.',
          chartData: []
        };
      }

      const meanX = pairs.reduce((a, b) => a + b.x, 0) / N;
      const meanY = pairs.reduce((a, b) => a + b.y, 0) / N;

      let num = 0;
      let denX = 0;
      let denY = 0;

      pairs.forEach(p => {
        const dx = p.x - meanX;
        const dy = p.y - meanY;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      });

      const rVal = (denX > 0 && denY > 0) ? num / Math.sqrt(denX * denY) : 0;
      const df = N - 2;
      const tStat = (Math.abs(rVal) < 1 && df > 0) ? rVal * Math.sqrt(df / (1 - rVal * rVal)) : 0;
      const pVal = tDistributionPValue(tStat, df);
      const isSig = pVal < 0.05;
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      const absR = Math.abs(rVal);
      let strength = 'Sangat Lemah';
      if (absR >= 0.7) strength = 'Sangat Kuat';
      else if (absR >= 0.5) strength = 'Kuat';
      else if (absR >= 0.3) strength = 'Sedang';
      else if (absR >= 0.1) strength = 'Lemah';

      const direction = rVal >= 0 ? 'Positif (Searah)' : 'Negatif (Berlawanan Arah)';

      const decisionHeadline = isSig 
        ? `Terdapat Hubungan Korelasi Signifikan antara ${CONTINUOUS_LABELS[contVar1]} dan ${CONTINUOUS_LABELS[contVar2]} (r = ${rVal.toFixed(3)}, p = ${pValFormatted} < 0.05)`
        : `Tidak Terdapat Hubungan Korelasi Signifikan (r = ${rVal.toFixed(3)}, p = ${pValFormatted} ≥ 0.05)`;

      const scatterData = pairs.map((p, idx) => ({
        id: idx + 1,
        VarX: Number(p.x.toFixed(2)),
        VarY: Number(p.y.toFixed(2))
      }));

      const narrative = `Berdasarkan Uji Korelasi Pearson antara ${CONTINUOUS_LABELS[contVar1]} dan ${CONTINUOUS_LABELS[contVar2]} pada N = ${N} responden, diperoleh koefisien korelasi r = ${rVal.toFixed(3)}, t-hitung = ${tStat.toFixed(3)}, df = ${df}, dan p-value = ${pValFormatted}. Oleh karena p-value ${isSig ? '< 0.05' : '≥ 0.05'}, maka ${isSig ? 'terdapat hubungan korelasi yang signifikan secara statistik' : 'tidak terdapat hubungan korelasi yang signifikan'}. Arah hubungan bersifat ${direction} dengan kekuatan korelasi berkatagori ${strength}.`;

      return {
        title: 'Uji Korelasi Pearson',
        decisionHeadline,
        isSignificant: isSig,
        pValText: pValFormatted,
        testStatLabel: 'Koefisien Korelasi (r)',
        testStatVal: rVal.toFixed(3),
        df,
        sampleN: N,
        effectSizeText: `${strength} (${direction})`,
        narrative,
        chartData: scatterData
      };
    }

    // Default fallback
    return {
      title: 'Modul Analisis Data',
      decisionHeadline: 'Silakan jalankan analisis data',
      isSignificant: false,
      pValText: 'N/A',
      testStatLabel: 'Statistik',
      testStatVal: '0.00',
      df: 0,
      sampleN: N,
      effectSizeText: 'N/A',
      narrative: 'Pilih variabel pengujian dan tekan tombol Jalankan Analisis.',
      chartData: []
    };
  }, [effectiveTest, varXCat, varYCat, contVar1, contVar2, binaryGroupVar, filteredRespondents, normalityData]);

  // Handle Copy Academic Narrative
  const handleCopyNarrative = () => {
    if (analysisOutput.narrative) {
      navigator.clipboard.writeText(analysisOutput.narrative);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 3000);
    }
  };

  // Add Qualitative Entry
  const handleAddQualitativeFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeedbackName || !newFeedbackComplaint) return;

    setCustomSubjectiveFeedback(prev => [
      {
        respondentName: newFeedbackName,
        varXCategory: newFeedbackGroupX,
        varYCategory: 'Perlu Perawatan / Rujukan',
        complaintText: newFeedbackComplaint,
        perceivedBarrier: newFeedbackBarrier || 'Keterbatasan informasi perawatan gigi.',
        oralHygieneHabit: newFeedbackHabit || 'Menyikat gigi saat mandi saja.'
      },
      ...prev
    ]);

    setNewFeedbackName('');
    setNewFeedbackComplaint('');
    setNewFeedbackBarrier('');
    setNewFeedbackHabit('');
    setShowQuestionnaireModal(false);
  };

  // Export to Excel function
  const handleExportExcel = () => {
    if (analysisOutput.sampleN === 0) return;

    const dataRows: any[] = [];
    dataRows.push(['MODUL ANALISIS DATA TERPADU - DENTASYNC PRO']);
    dataRows.push([`Sesi Pemeriksaan: ${currentSessionName}`]);
    dataRows.push([`Jenis Uji Statistik: ${analysisOutput.title}`]);
    dataRows.push([`Hasil Keputusan: ${analysisOutput.decisionHeadline}`]);
    dataRows.push([`Ukuran Sampel (N): ${analysisOutput.sampleN}`]);
    dataRows.push([`Parameter Statistik: ${analysisOutput.testStatLabel} = ${analysisOutput.testStatVal}`]);
    dataRows.push([`p-value: ${analysisOutput.pValText}`]);
    dataRows.push([]);
    dataRows.push(['SINTESIS NARASI AKADEMIK:']);
    dataRows.push([analysisOutput.narrative]);

    const ws = XLSX.utils.aoa_to_sheet(dataRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hasil Analisis');
    XLSX.writeFile(wb, `Analisis_Data_${Date.now()}.xlsx`);
  };

  return (
    <div className="space-y-8 animate-fadeIn text-slate-900 dark:text-slate-100" id="data-analytics-module">
      
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-teal-900/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-500/20 border border-teal-500/30 rounded-full text-teal-300 text-[11px] font-bold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>Smart Biostatistics Analytics Workflow</span>
            </div>
            <h2 className="text-xl sm:text-3xl font-black font-display tracking-tight text-white">
              Modul Analisis Data (Bivariat &amp; Uji Normalitas)
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-medium">
              Sistem secara otomatis menguji distribusi normalitas data dan merekomendasikan uji statistik yang tepat (Chi-Square, t-Test, Mann-Whitney, Wilcoxon, Pearson) lengkap dengan Bento Grid visual dan narasi akademik instan.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={analysisOutput.sampleN === 0}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={analysisOutput.sampleN === 0}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-slate-200 border border-white/20 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. PANEL PEMILIH VARIBEL & TOMBOL UTAMA "▶️ JALANKAN ANALISIS" */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Activity className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider font-display">
                Konfigurasi Analisis &amp; Pemilihan Variabel
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Pilih variabel yang akan diuji, lalu tekan tombol Jalankan Analisis.
              </p>
            </div>
          </div>
          
          <span className="text-xs font-extrabold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-3 py-1.5 rounded-xl border border-teal-200/80 dark:border-teal-900/40 shrink-0 self-start sm:self-auto">
            Sampel Aktif: {filteredRespondents.length} Pasien
          </span>
        </div>

        {/* 2.1 Mode Uji Options */}
        <div className="space-y-2">
          <label className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 block font-display">
            1. Mode Uji / Metode Statistik:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {[
              { id: 'auto', label: '⚡ Rekomendasi Otomatis', desc: 'Auto Normalitas Check', icon: Zap },
              { id: 'chi_square', label: 'Chi-Square (χ²)', desc: 'Kategorik vs Kategorik', icon: GitCompare },
              { id: 't_test', label: 't-Test Independen', desc: 'Parametrik (Mean)', icon: TrendingUp },
              { id: 'mann_whitney', label: 'Mann-Whitney U', desc: 'Non-Parametrik', icon: Layers },
              { id: 'wilcoxon', label: 'Uji Wilcoxon', desc: 'Beda Berpasangan', icon: CheckSquare },
              { id: 'korelasi', label: 'Korelasi Pearson', desc: 'Hubungan Kontinu', icon: BarChart2 },
              { id: 'normalitas', label: 'Uji Normalitas', desc: 'Shapiro / KS Detail', icon: Activity }
            ].map(item => {
              const IconComp = item.icon;
              const isSelected = selectedTest === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedTest(item.id as StatisticalTestType)}
                  className={`p-3 rounded-2xl border text-left transition duration-200 cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-teal-600 text-white border-teal-700 shadow-md shadow-teal-600/20 scale-102 font-black'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <IconComp className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-teal-600 dark:text-teal-400'}`} />
                    {isSelected && <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span>}
                  </div>
                  <div>
                    <span className="text-xs font-black block truncate font-display">{item.label}</span>
                    <span className={`text-[9px] font-semibold block truncate ${isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {item.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2.2 Variable Selection Inputs */}
        <div className="p-4 bg-teal-50/40 dark:bg-slate-850/60 rounded-2xl border border-teal-100 dark:border-slate-800 space-y-4">
          <span className="text-[11px] font-black uppercase tracking-wider text-teal-900 dark:text-teal-300 block font-display">
            2. Variabel Independen (X) &amp; Dependen (Y):
          </span>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-bold">
            
            {/* Variabel X / Kelompok */}
            <div className="space-y-1.5">
              <label className="text-slate-600 dark:text-slate-300">Variabel X (Independen / Kelompok):</label>
              {(selectedTest === 'chi_square') ? (
                <select
                  value={varXCat}
                  onChange={(e) => setVarXCat(e.target.value as CategoricalVarX)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 font-extrabold focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="kelompokUmur">Kelompok Umur Pasien</option>
                  <option value="gender">Jenis Kelamin (Gender)</option>
                  <option value="petugas">Petugas / Surveyor Pemeriksa</option>
                </select>
              ) : (selectedTest === 't_test' || selectedTest === 'mann_whitney' || selectedTest === 'auto') ? (
                <select
                  value={binaryGroupVar}
                  onChange={(e) => setBinaryGroupVar(e.target.value as 'gender' | 'statusRujukan')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 font-extrabold focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="gender">Jenis Kelamin (Laki-laki vs Perempuan)</option>
                  <option value="statusRujukan">Status Rujukan (Perlu Rujuk vs Mandiri)</option>
                </select>
              ) : (
                <select
                  value={contVar1}
                  onChange={(e) => setContVar1(e.target.value as ContinuousVarKey)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 font-extrabold focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="ohisScore">Skor Kebersihan Mulut OHI-S</option>
                  <option value="dmft">Indeks DMF-T Gigi Tetap</option>
                  <option value="deft">Indeks def-t Gigi Sulung</option>
                  <option value="gigiTetapKaries">Jumlah Gigi Berlubang (D)</option>
                  <option value="umur">Umur Pasien (Tahun)</option>
                </select>
              )}
            </div>

            {/* Variabel Y / Ukuran Hasil */}
            <div className="space-y-1.5">
              <label className="text-slate-600 dark:text-slate-300">Variabel Y (Dependen / Hasil Ukur):</label>
              {(selectedTest === 'chi_square') ? (
                <select
                  value={varYCat}
                  onChange={(e) => setVarYCat(e.target.value as CategoricalVarY)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 font-extrabold focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="statusRujukan">Status Rujukan (Rujuk vs Mandiri)</option>
                  <option value="kategoriDmft">Kategori Keparahan DMF-T</option>
                  <option value="kondisiMukosa">Kondisi Mukosa Oral (Normal vs Berkelainan)</option>
                </select>
              ) : (
                <select
                  value={contVar1}
                  onChange={(e) => setContVar1(e.target.value as ContinuousVarKey)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-teal-200 dark:border-slate-700 font-extrabold focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="ohisScore">Skor Kebersihan Mulut OHI-S</option>
                  <option value="dmft">Indeks DMF-T Gigi Tetap</option>
                  <option value="deft">Indeks def-t Gigi Sulung</option>
                  <option value="gigiTetapKaries">Jumlah Gigi Berlubang (D - Decay)</option>
                  <option value="gigiTetapTumpatan">Jumlah Gigi Ditambal (F - Filling)</option>
                  <option value="gigiTetapDicabut">Jumlah Gigi Dicabut (M - Missing)</option>
                  <option value="umur">Umur Pasien (Tahun)</option>
                </select>
              )}
            </div>

          </div>
        </div>

        {/* 2.3 MAIN IJO TOSCA BUTTON "▶️ JALANKAN ANALISIS" */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium italic">
            *Kalkulasi dijalankan secara instan pada dataset aktif ({filteredRespondents.length} responden).
          </p>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={isExecuting}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-2xl font-black text-xs sm:text-sm shadow-md shadow-teal-600/30 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer flex items-center justify-center gap-2.5 tracking-wider uppercase"
          >
            {isExecuting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Mengkalkulasi Biostatistik...</span>
              </>
            ) : (
              <>
                <Play className="w-4.5 h-4.5 fill-current" />
                <span>▶️ Jalankan Analisis</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* 3. MODERN BENTO GRID RESULTS DISPLAY (#0d9488 TOSCA THEME) */}
      <div id="analysis-bento-results" className="space-y-6">
        
        {/* BENTO ROW 1: BANNER KEPUTUSAN UTAMA & HIPOTESIS */}
        <div className={`p-6 sm:p-7 rounded-3xl border shadow-xs space-y-3 transition-all ${
          analysisOutput.isSignificant
            ? 'bg-gradient-to-br from-teal-900 via-emerald-950 to-slate-900 border-teal-500/40 text-white'
            : 'bg-gradient-to-br from-slate-900 via-slate-850 to-teal-950 border-slate-700 text-white'
        }`}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
              analysisOutput.isSignificant
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            }`}>
              {analysisOutput.isSignificant ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Info className="w-3.5 h-3.5 text-amber-400" />}
              <span>{analysisOutput.isSignificant ? 'H0 Ditolak (Signifikan)' : 'H0 Diterima (Tidak Signifikan)'}</span>
            </span>

            {/* Auto Rationale Tag if auto mode */}
            {autoDecisionRationale && (
              <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-teal-400/10 text-teal-300 border border-teal-400/30">
                {autoDecisionRationale}
              </span>
            )}
          </div>

          <h3 className="text-lg sm:text-xl font-black font-display tracking-tight text-white">
            {analysisOutput.decisionHeadline}
          </h3>
        </div>

        {/* BENTO ROW 2: 4 CARD PARAMETER STATISTIK RINGKASAN */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          
          {/* Card 1: Test Statistic */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block font-display">
              {analysisOutput.testStatLabel}
            </span>
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white block">
              {analysisOutput.testStatVal}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              df = {analysisOutput.df}
            </span>
          </div>

          {/* Card 2: p-Value */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block font-display">
              Nilai Signifikansi (p-Value)
            </span>
            <span className={`text-2xl font-black font-mono block ${
              analysisOutput.isSignificant ? 'text-teal-600 dark:text-teal-400' : 'text-slate-700 dark:text-slate-300'
            }`}>
              {analysisOutput.pValText}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              {analysisOutput.isSignificant ? 'p < 0.05 (Signifikan)' : 'p ≥ 0.05 (Tidak Signifikan)'}
            </span>
          </div>

          {/* Card 3: Sample Size N */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block font-display">
              Ukuran Sampel (N)
            </span>
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white block">
              {analysisOutput.sampleN}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              Responden Teranalisis
            </span>
          </div>

          {/* Card 4: Effect Size / Parameter */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block font-display">
              Parameter / Ukuran Efek
            </span>
            <span className="text-sm font-black text-slate-900 dark:text-white block truncate" title={analysisOutput.effectSizeText}>
              {analysisOutput.effectSizeText}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              {analysisOutput.title}
            </span>
          </div>

        </div>

        {/* BENTO ROW 3: RECHARTS INTERACTIVE GRAPH & ACADEMIC NARRATIVE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left: Recharts Visualization (7 Cols) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Visualisasi Grafik Interaktif</span>
              </h4>
              <span className="text-[10px] font-extrabold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950 px-2.5 py-1 rounded-full">
                Recharts Engine
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {(effectiveTest === 'chi_square') ? (
                  <BarChart data={analysisOutput.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="categoryX" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    {analysisOutput.yCategories?.map((yCat: string, idx: number) => (
                      <Bar 
                        key={yCat} 
                        dataKey={yCat} 
                        name={yCat} 
                        fill={['#0d9488', '#3b82f6', '#f59e0b', '#e11d48'][idx % 4]} 
                        radius={[6, 6, 0, 0]} 
                      />
                    ))}
                  </BarChart>
                ) : (effectiveTest === 't_test' || effectiveTest === 'mann_whitney') ? (
                  <BarChart data={analysisOutput.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="Kelompok" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                    <Bar dataKey={effectiveTest === 't_test' ? 'Mean' : 'Median'} fill="#0d9488" radius={[8, 8, 0, 0]} />
                  </BarChart>
                ) : (effectiveTest === 'korelasi') ? (
                  <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="VarX" name="Variabel X" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="VarY" name="Variabel Y" tick={{ fontSize: 11 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                    <Scatter name="Responden" data={analysisOutput.chartData} fill="#0d9488" />
                  </ScatterChart>
                ) : (
                  <BarChart data={analysisOutput.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="binLabel" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                    <Bar dataKey="Frekuensi" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Academic Narrative Card (5 Cols) */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                  <MessageSquareQuote className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Sintesis Narasi Laporan Akademik</span>
                </h4>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                {analysisOutput.narrative}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleCopyNarrative}
                className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-2xl font-extrabold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedToast ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span>✓ Narasi Berhasil Disalin ke Clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>📋 Salin Narasi Laporan</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </div>

        {/* BENTO ROW 4: COLLAPSIBLE ACCORDION FOR NORMALITY TEST DETAILS */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          
          <button
            type="button"
            onClick={() => setShowNormalityDetails(!showNormalityDetails)}
            className="w-full p-5 text-left flex items-center justify-between bg-slate-50/70 dark:bg-slate-850/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <Activity className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider font-display flex items-center gap-2">
                  <span>Lihat Detail Uji Normalitas (Histogram &amp; Q-Q Plot)</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    normalityData.activeTest.isNormal 
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300' 
                      : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                  }`}>
                    {normalityData.activeTest.isNormal ? 'Normal (p > 0.05)' : 'Tidak Normal (p ≤ 0.05)'}
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                  Pengujian Kolmogorov-Smirnov &amp; Shapiro-Wilk untuk variabel: <strong>{CONTINUOUS_LABELS[contVar1]}</strong>
                </p>
              </div>
            </div>

            {showNormalityDetails ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </button>

          {showNormalityDetails && (
            <div className="p-6 border-t border-slate-100 dark:border-slate-800 space-y-6 animate-fadeIn">
              
              {/* Parameter Table: Shapiro-Wilk vs Kolmogorov-Smirnov */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Shapiro-Wilk */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100">Shapiro-Wilk Test (N ≤ 50)</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                      normalityData.swResult.isNormal ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {normalityData.swResult.isNormal ? 'Normal' : 'Tidak Normal'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div><span className="text-slate-400 block text-[10px]">Statistik (W):</span> <strong>{normalityData.swResult.statisticValue.toFixed(4)}</strong></div>
                    <div><span className="text-slate-400 block text-[10px]">p-Value:</span> <strong>{normalityData.swResult.pValue.toFixed(4)}</strong></div>
                  </div>
                </div>

                {/* Kolmogorov-Smirnov */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100">Kolmogorov-Smirnov (N &gt; 50)</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                      normalityData.ksResult.isNormal ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {normalityData.ksResult.isNormal ? 'Normal' : 'Tidak Normal'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div><span className="text-slate-400 block text-[10px]">Statistik (D):</span> <strong>{normalityData.ksResult.statisticValue.toFixed(4)}</strong></div>
                    <div><span className="text-slate-400 block text-[10px]">p-Value:</span> <strong>{normalityData.ksResult.pValue.toFixed(4)}</strong></div>
                  </div>
                </div>

              </div>

              {/* Sub-tab toggle: Histogram vs Q-Q Plot */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <button
                    type="button"
                    onClick={() => setNormalityChartTab('histogram')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      normalityChartTab === 'histogram'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Histogram &amp; Kurva Normal (Bell Curve)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNormalityChartTab('qqplot')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      normalityChartTab === 'qqplot'
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Q-Q Plot Scatter
                  </button>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {normalityChartTab === 'histogram' ? (
                      <ComposedChart data={normalityData.histogramBins} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                        <XAxis dataKey="binLabel" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="actualCount" name="Frekuensi Aktual" fill="#0d9488" radius={[6, 6, 0, 0]} />
                        <Line type="monotone" dataKey="expectedCount" name="Kurva Normal Teoretis" stroke="#f59e0b" strokeWidth={2} dot={false} />
                      </ComposedChart>
                    ) : (
                      <ScatterChart margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="theoreticalZ" name="Z-Score Teoretis" tick={{ fontSize: 11 }} />
                        <YAxis dataKey="sampleValue" name="Nilai Sampel" tick={{ fontSize: 11 }} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ borderRadius: '12px', fontSize: '11px' }} />
                        <Scatter name="Responden" data={normalityData.qqPoints.points} fill="#0d9488" />
                      </ScatterChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </div>

            </div>
          )}

        </div>

      </div>

      {/* 4. QUALITATIVE RESPONDENT CONTEXT (FEATURE PRESERVATION SAFEGUARD) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquareQuote className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display">
              Catatan Kualitatif &amp; Keluhan Subjektif Pasien
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setShowQuestionnaireModal(true)}
            className="px-3.5 py-1.5 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900/60 text-teal-900 dark:text-teal-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-teal-200 dark:border-teal-900/40"
          >
            + Tambah Catatan Pasien
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {customSubjectiveFeedback.map((item, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/60 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">{item.respondentName}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                  {item.varYCategory}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 italic">"{item.complaintText}"</p>
              <div className="text-[10px] text-slate-500 pt-1 space-y-0.5">
                <div><strong>Kendala Perawatan:</strong> {item.perceivedBarrier}</div>
                <div><strong>Kebiasaan Sikat Gigi:</strong> {item.oralHygieneHabit}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL: ADD QUALITATIVE ENTRY */}
      {showQuestionnaireModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 animate-scaleIn">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display">
                Tambah Catatan Keluhan Subjektif Pasien
              </h3>
              <button 
                onClick={() => setShowQuestionnaireModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer font-extrabold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddQualitativeFeedback} className="space-y-4 text-xs font-bold">
              <div className="space-y-1">
                <label className="text-slate-600 dark:text-slate-300">Nama Pasien &amp; Umur:</label>
                <input
                  type="text"
                  placeholder="Contoh: Rina Melati (32 thn)"
                  value={newFeedbackName}
                  onChange={(e) => setNewFeedbackName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-600 dark:text-slate-300">Keluhan Utama / Subjektif:</label>
                <textarea
                  placeholder="Deskripsi keluhan pasien..."
                  value={newFeedbackComplaint}
                  onChange={(e) => setNewFeedbackComplaint(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 h-20"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-600 dark:text-slate-300">Kendala Perawatan Gigi:</label>
                <input
                  type="text"
                  placeholder="Contoh: Takut biaya / takut dokter gigi"
                  value={newFeedbackBarrier}
                  onChange={(e) => setNewFeedbackBarrier(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-600 dark:text-slate-300">Kebiasaan Menyikat Gigi:</label>
                <input
                  type="text"
                  placeholder="Contoh: 2x sehari saat mandi"
                  value={newFeedbackHabit}
                  onChange={(e) => setNewFeedbackHabit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowQuestionnaireModal(false)}
                  className="px-4 py-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-extrabold shadow-xs transition cursor-pointer"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
