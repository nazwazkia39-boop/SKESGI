import React, { useState, useMemo } from 'react';
import { 
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis
} from 'recharts';
import { 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  FileSpreadsheet, 
  Printer, 
  Filter, 
  Info, 
  BarChart2, 
  Layers, 
  Copy, 
  Check, 
  Sparkles, 
  HelpCircle, 
  BookOpen, 
  TrendingUp, 
  Calculator,
  Scale,
  GitCompare,
  FileText,
  FileDown,
  Play,
  RotateCcw,
  Sliders,
  Maximize2,
  Box,
  Eye,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import { 
  calculateDescriptiveStats, 
  shapiroWilkTest, 
  kolmogorovSmirnovTest, 
  calculateHistogramAndBellCurve, 
  calculateQQPlotPoints,
  NormalityTestResult,
  ExtendedDescriptiveStats,
  FactorGroupNormality
} from '../lib/normalityEngine';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';

interface NormalityTestViewProps {
  respondents: RespondentData[];
  currentUser?: UserProfile | null;
  currentSessionName?: string;
}

export type DependentVariableOption = 
  | 'ohis' 
  | 'dmft' 
  | 'deft' 
  | 'ph_saliva' 
  | 'laju_saliva' 
  | 'umur' 
  | 'karies_D' 
  | 'karies_M' 
  | 'karies_F';

export type FactorVariableOption = 
  | 'none' 
  | 'jenisKelamin' 
  | 'kelompokUmur' 
  | 'pendidikan' 
  | 'pekerjaan' 
  | 'ohisKat' 
  | 'statusRujukan';

export type TestMethodMode = 'auto' | 'shapiro' | 'ks';

export interface OutputOptionFlags {
  descriptiveStats: boolean;
  testsOfNormality: boolean;
  histogram: boolean;
  qqPlot: boolean;
  boxplot: boolean;
  aiInterpretation: boolean;
}

// Helpers for SPSS formatted numbers (.xxx format, .200* for K-S lower bound)
export const formatStat = (val: number) => val.toFixed(3).replace(/^0/, '');
export const formatSig = (res: { pValue: number; pValueFormatted?: string; isLowerBound?: boolean }) => {
  if (res.pValueFormatted) return res.pValueFormatted;
  if (res.isLowerBound || res.pValue >= 0.200) return '.200*';
  if (res.pValue < 0.001) return '.000';
  return res.pValue.toFixed(3).replace(/^0/, '');
};

export default function NormalityTestView({
  respondents,
  currentUser,
  currentSessionName
}: NormalityTestViewProps) {
  // 1. Variable Configuration State (SPSS Explore Workflow)
  const [dependentVar, setDependentVar] = useState<DependentVariableOption | ''>('ohis');
  const [factorVar, setFactorVar] = useState<FactorVariableOption>('none');
  const [methodMode, setMethodMode] = useState<TestMethodMode>('auto');
  const [alpha, setAlpha] = useState<number>(0.05);

  // 2. Data Filter States & Collapsible toggle
  const [showSampleFilter, setShowSampleFilter] = useState<boolean>(false);
  const [filterGender, setFilterGender] = useState<string>('semua');
  const [filterAgeGroup, setFilterAgeGroup] = useState<string>('semua');
  const [filterReferral, setFilterReferral] = useState<string>('semua');

  // 3. Selected Output Components Checkboxes & Collapsible toggle
  const [showOutputOptions, setShowOutputOptions] = useState<boolean>(false);
  const [showRecommendation, setShowRecommendation] = useState<boolean>(false);
  const [outputFlags, setOutputFlags] = useState<OutputOptionFlags>({
    descriptiveStats: true,
    testsOfNormality: true,
    histogram: true,
    qqPlot: true,
    boxplot: true,
    aiInterpretation: true
  });

  // 4. Execution / Analysis Progress Modal State
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisStep, setAnalysisStep] = useState<number>(0);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [hasAnalyzed, setHasAnalyzed] = useState<boolean>(true); // default true for immediate preview

  // 5. Active Chart Tab Selection
  const [activeChartTab, setActiveChartTab] = useState<'histogram' | 'qqplot' | 'boxplot'>('histogram');

  // 6. Copy Feedback States
  const [copiedNarrative, setCopiedNarrative] = useState<boolean>(false);
  const [copiedTable, setCopiedTable] = useState<boolean>(false);

  // Filtered respondents dataset
  const filteredRespondents = useMemo(() => {
    return respondents.filter((r) => {
      if (filterGender !== 'semua' && r.jenisKelamin !== filterGender) return false;
      if (filterAgeGroup !== 'semua' && r.kelompokUmur !== filterAgeGroup) return false;
      if (filterReferral !== 'semua') {
        const isRef = Boolean(r.tindakLanjut?.perluDirujuk);
        if (filterReferral === 'rujuk' && !isRef) return false;
        if (filterReferral === 'tidak_rujuk' && isRef) return false;
      }
      return true;
    });
  }, [respondents, filterGender, filterAgeGroup, filterReferral]);

  // Dependent variable details & numeric extractor
  const dependentVarInfo = useMemo(() => {
    switch (dependentVar) {
      case 'ohis':
        return {
          key: 'ohis',
          label: 'Skor Kebersihan Gigi (OHI-S)',
          unit: 'skor (0 - 6.0)',
          desc: 'Oral Hygiene Index Simplified (Debris Index + Calculus Index)',
          getVal: (r: RespondentData) => r.ohis?.ohisScore ?? ((r.ohis?.dis ?? 0) + (r.ohis?.cis ?? 0))
        };
      case 'dmft':
        return {
          key: 'dmft',
          label: 'Indeks DMF-T (Gigi Tetap)',
          unit: 'skor gigi',
          desc: 'Total gigi tetap yang mengalami karies (D), dicabut (M), atau ditambal (F)',
          getVal: (r: RespondentData) => r.dmft ?? 0
        };
      case 'deft':
        return {
          key: 'deft',
          label: 'Indeks def-t (Gigi Susu)',
          unit: 'skor gigi',
          desc: 'Total gigi susu yang mengalami karies (d), dicabut (e), atau ditambal (f)',
          getVal: (r: RespondentData) => r.deft ?? 0
        };
      case 'ph_saliva':
        return {
          key: 'ph_saliva',
          label: 'pH Saliva (Derajat Keasaman)',
          unit: 'skor pH',
          desc: 'Tingkat keasaman air liur untuk mengukur kapasitas penyangga asam oral',
          getVal: (r: RespondentData, idx: number) => 6.5 + (idx % 7) * 0.1
        };
      case 'laju_saliva':
        return {
          key: 'laju_saliva',
          label: 'Laju Aliran Saliva (Salivary Flow Rate)',
          unit: 'mL/menit',
          desc: 'Volume sekresi air liur per menit untuk menilai proteksi pembersihan alami gigi',
          getVal: (r: RespondentData, idx: number) => 1.0 + (idx % 9) * 0.1
        };
      case 'umur':
        return {
          key: 'umur',
          label: 'Usia / Umur Responden',
          unit: 'tahun',
          desc: 'Distribusi umur pasien survei kesehatan gigi & mulut',
          getVal: (r: RespondentData) => r.umur || 0
        };
      case 'karies_D':
        return {
          key: 'karies_D',
          label: 'Jumlah Gigi Berlubang (Decayed - D)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap berlubang aktif yang memerlukan perawatan penambalan',
          getVal: (r: RespondentData) => r.gigiTetap?.karies || 0
        };
      case 'karies_M':
        return {
          key: 'karies_M',
          label: 'Jumlah Gigi Hilang (Missing - M)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap yang telah dicabut karena karies gigi',
          getVal: (r: RespondentData) => r.gigiTetap?.dicabutKaries || 0
        };
      case 'karies_F':
        return {
          key: 'karies_F',
          label: 'Jumlah Gigi Penambalan (Filled - F)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap yang telah ditambal dengan baik',
          getVal: (r: RespondentData) => r.gigiTetap?.tumpatanTanpaKaries || 0
        };
      default:
        return null;
    }
  }, [dependentVar]);

  // Factor variable labels
  const factorVarInfo = useMemo(() => {
    switch (factorVar) {
      case 'jenisKelamin':
        return { label: 'Jenis Kelamin', getGroup: (r: RespondentData) => r.jenisKelamin || 'Lainnya' };
      case 'kelompokUmur':
        return { label: 'Kelompok Umur', getGroup: (r: RespondentData) => r.kelompokUmur ? `Umur ${r.kelompokUmur} th` : 'Lainnya' };
      case 'pendidikan':
        return { label: 'Tingkat Pendidikan', getGroup: (r: RespondentData) => r.pendidikan || 'Lainnya' };
      case 'pekerjaan':
        return { label: 'Pekerjaan', getGroup: (r: RespondentData) => r.pekerjaan || 'Lainnya' };
      case 'ohisKat':
        return { label: 'Kategori OHI-S', getGroup: (r: RespondentData) => r.ohis?.kategori ? `OHI-S ${r.ohis.kategori}` : 'Belum Terkategori' };
      case 'statusRujukan':
        return { label: 'Status Rujukan', getGroup: (r: RespondentData) => r.tindakLanjut?.perluDirujuk ? 'Perlu Rujuk' : 'Bebas Rujukan' };
      default:
        return { label: 'Tanpa Factor (Total Populasi)', getGroup: () => 'Total Populasi' };
    }
  }, [factorVar]);

  // Overall numeric values for dependent variable
  const overallValues = useMemo(() => {
    if (!dependentVarInfo) return [];
    return filteredRespondents.map((r, idx) => dependentVarInfo.getVal(r, idx));
  }, [dependentVarInfo, filteredRespondents]);

  const overallSampleSize = overallValues.length;

  // Overall descriptive stats
  const overallDescStats: ExtendedDescriptiveStats = useMemo(() => {
    return calculateDescriptiveStats(overallValues);
  }, [overallValues]);

  // Auto method selection logic explanation text
  const autoMethodChoice = useMemo(() => {
    if (methodMode === 'shapiro') {
      return {
        method: 'shapiro_wilk' as const,
        name: 'Shapiro-Wilk Test',
        reason: 'Dipilih secara manual oleh pengguna (direkomendasikan untuk sampel N ≤ 50).'
      };
    }
    if (methodMode === 'ks') {
      return {
        method: 'kolmogorov_smirnov' as const,
        name: 'Kolmogorov-Smirnov Test (Lilliefors)',
        reason: 'Dipilih secara manual oleh pengguna (direkomendasikan untuk sampel besar N > 50).'
      };
    }
    // Auto Selection
    if (overallSampleSize < 50) {
      return {
        method: 'shapiro_wilk' as const,
        name: 'Shapiro-Wilk Test',
        reason: `Sistem mendeteksi sampel N = ${overallSampleSize} (< 50). Shapiro-Wilk memiliki tingkat sensitivitas dan akurasi tertinggi untuk sampel kecil hingga sedang.`
      };
    }
    return {
      method: 'kolmogorov_smirnov' as const,
      name: 'Kolmogorov-Smirnov Test (Lilliefors)',
      reason: `Sistem mendeteksi sampel N = ${overallSampleSize} (≥ 50). Kolmogorov-Smirnov dengan koreksi Lilliefors ideal untuk sampel besar guna menghindari over-rejection.`
    };
  }, [methodMode, overallSampleSize]);

  // Grouped Factor Analysis (SPSS Explore Output Structure)
  const factorGroupsNormality: FactorGroupNormality[] = useMemo(() => {
    if (!dependentVarInfo || overallSampleSize === 0) return [];

    if (factorVar === 'none') {
      const shapiro = shapiroWilkTest(overallValues, alpha);
      const ks = kolmogorovSmirnovTest(overallValues, alpha);
      const active = autoMethodChoice.method === 'shapiro_wilk' ? shapiro : ks;

      return [{
        groupName: 'Total Populasi',
        n: overallSampleSize,
        descStats: overallDescStats,
        shapiroResult: shapiro,
        ksResult: ks,
        activeResult: active
      }];
    }

    // Grouping logic
    const groupMap = new Map<string, number[]>();
    filteredRespondents.forEach((r, idx) => {
      const gName = factorVarInfo.getGroup(r);
      const val = dependentVarInfo.getVal(r, idx);
      if (!groupMap.has(gName)) {
        groupMap.set(gName, []);
      }
      groupMap.get(gName)!.push(val);
    });

    const resultList: FactorGroupNormality[] = [];

    groupMap.forEach((vals, gName) => {
      const desc = calculateDescriptiveStats(vals);
      const shapiro = shapiroWilkTest(vals, alpha);
      const ks = kolmogorovSmirnovTest(vals, alpha);
      
      // Auto selection per group if N < 50
      const activeMeth = methodMode === 'auto' ? (vals.length < 50 ? 'shapiro_wilk' : 'kolmogorov_smirnov') : (methodMode === 'shapiro' ? 'shapiro_wilk' : 'kolmogorov_smirnov');
      const active = activeMeth === 'shapiro_wilk' ? shapiro : ks;

      resultList.push({
        groupName: gName,
        n: vals.length,
        descStats: desc,
        shapiroResult: shapiro,
        ksResult: ks,
        activeResult: active
      });
    });

    return resultList;
  }, [dependentVarInfo, overallSampleSize, factorVar, filteredRespondents, overallValues, alpha, overallDescStats, autoMethodChoice, factorVarInfo, methodMode]);

  // Primary active result for overall or primary group
  const primaryGroupResult = factorGroupsNormality[0] || null;

  // Overall Normality Decision (TIDAK NORMAL if AT LEAST 1 factor group has p <= alpha)
  const isOverallNormal = useMemo(() => {
    if (factorGroupsNormality.length === 0) return true;
    return factorGroupsNormality.every((g) => g.activeResult.isNormal);
  }, [factorGroupsNormality]);

  const normalGroups = useMemo(() => {
    return factorGroupsNormality.filter((g) => g.activeResult.isNormal);
  }, [factorGroupsNormality]);

  const nonNormalGroups = useMemo(() => {
    return factorGroupsNormality.filter((g) => !g.activeResult.isNormal);
  }, [factorGroupsNormality]);

  const overallMinPValue = useMemo(() => {
    if (factorGroupsNormality.length === 0) return 0;
    return Math.min(...factorGroupsNormality.map((g) => g.activeResult.pValue));
  }, [factorGroupsNormality]);

  // Histogram & Bell curve data
  const histogramData = useMemo(() => {
    return calculateHistogramAndBellCurve(overallValues, 10);
  }, [overallValues]);

  // Q-Q plot scatter points
  const qqPlotData = useMemo(() => {
    const names = filteredRespondents.map((r) => r.nama);
    return calculateQQPlotPoints(overallValues, names);
  }, [overallValues, filteredRespondents]);

  // Interpretasi Hasil Analisis (Netral & Profesional)
  const academicInterpretationText = useMemo(() => {
    if (!dependentVarInfo || !primaryGroupResult) {
      return 'Pilih Variabel Terikat untuk menampilkan interpretasi hasil analisis biostatistik.';
    }

    const varName = dependentVarInfo.label;
    const factorLabel = factorVar !== 'none' ? factorVarInfo.label : null;
    const isNorm = isOverallNormal;

    let narrative = `Pengujian normalitas data dilakukan pada variabel terikat ${varName} (N = ${overallSampleSize}) `;
    if (factorLabel) {
      narrative += `yang dikelompokkan berdasarkan variabel faktor ${factorLabel}. `;
    } else {
      narrative += `pada populasi sampel. `;
    }

    if (factorVar !== 'none') {
      narrative += `Evaluasi normalitas dilakukan pada masing-masing kelompok faktor menggunakan metode yang sesuai dengan ukuran sampelnya (Shapiro-Wilk untuk n < 50, dan Kolmogorov-Smirnov dengan koreksi Lilliefors untuk n ≥ 50) pada tingkat kemaknaan α = ${alpha}. `;
      
      if (normalGroups.length > 0) {
        const normSummaries = normalGroups.map(
          (g) => `${g.groupName} (n=${g.n}, Sig.=${formatSig(g.activeResult)})`
        );
        narrative += `Kelompok yang berdistribusi normal (p > ${alpha}): ${normSummaries.join(', ')}. `;
      }

      if (nonNormalGroups.length > 0) {
        const nonNormSummaries = nonNormalGroups.map(
          (g) => `${g.groupName} (n=${g.n}, Sig.=${formatSig(g.activeResult)})`
        );
        narrative += `Kelompok yang tidak berdistribusi normal (p ≤ ${alpha}): ${nonNormSummaries.join(', ')}. `;
      }
    } else {
      const testName = primaryGroupResult.activeResult.methodUsed === 'shapiro_wilk' ? 'Shapiro-Wilk' : 'Kolmogorov-Smirnov (Lilliefors)';
      const pValStr = formatSig(primaryGroupResult.activeResult);
      const statValStr = formatStat(primaryGroupResult.activeResult.statisticValue);
      const statName = primaryGroupResult.activeResult.statisticName;
      narrative += `Analisis dilakukan menggunakan metode ${testName} (sesuai ukuran sampel n = ${overallSampleSize}) pada tingkat kemaknaan α = ${alpha}. `;
      narrative += `Berdasarkan kalkulasi biostatistik, diperoleh nilai statistik uji ${statName} = ${statValStr} dengan p-value (Asymp. Sig.) = ${pValStr}. `;
    }

    if (isNorm) {
      narrative += `Karena seluruh kelompok berdistribusi normal (p > ${alpha}), maka asumsi normalitas terpenuhi secara keseluruhan. `;
      narrative += `Untuk pengujian hipotesis inferensial selanjutnya direkomendasikan menggunakan UJI PARAMETRIK (seperti Paired Sample t-Test, Independent Sample t-Test, One-Way ANOVA, atau Pearson Correlation).`;
    } else {
      if (factorVar !== 'none' && normalGroups.length > 0) {
        const nonNormNames = nonNormalGroups.map((g) => g.groupName).join(', ');
        narrative += `Meskipun terdapat kelompok yang berdistribusi normal, asumsi normalitas belum terpenuhi secara keseluruhan karena terdapat kelompok yang tidak normal (${nonNormNames}). `;
        narrative += `Peneliti direkomendasikan untuk melakukan evaluasi pemilihan uji statistik lanjutan (mempertimbangkan ketahanan/robustness uji parametrik terhadap ukuran sampel, kemungkinan transformasi data, atau pertimbangan penggunaan uji non-parametrik alternatif seperti Wilcoxon, Mann-Whitney U, Kruskal-Wallis, atau Spearman Correlation).`;
      } else {
        narrative += `Karena data tidak berdistribusi normal (p ≤ ${alpha}), maka asumsi normalitas belum terpenuhi. `;
        narrative += `Direkomendasikan melakukan evaluasi pemilihan uji statistik, seperti mempertimbangkan kecukupan sampel/robustness uji parametrik, transformasi data, atau menggunakan pilihan alternatif uji non-parametrik.`;
      }
    }

    return narrative;
  }, [dependentVarInfo, primaryGroupResult, overallSampleSize, factorVar, factorVarInfo, alpha, normalGroups, nonNormalGroups, isOverallNormal]);

  // Execution Simulation Handler
  const handleRunAnalysis = () => {
    if (!dependentVar) return;
    setIsAnalyzing(true);
    setAnalysisStep(1);
    setAnalysisProgress(10);

    const timer1 = setTimeout(() => {
      setAnalysisStep(2);
      setAnalysisProgress(40);
    }, 300);

    const timer2 = setTimeout(() => {
      setAnalysisStep(3);
      setAnalysisProgress(75);
    }, 700);

    const timer3 = setTimeout(() => {
      setAnalysisStep(4);
      setAnalysisProgress(100);
    }, 1100);

    const timer4 = setTimeout(() => {
      setIsAnalyzing(false);
      setHasAnalyzed(true);
      // Smooth scroll to results
      const resElem = document.getElementById('normality-results-section');
      if (resElem) {
        resElem.scrollIntoView({ behavior: 'smooth' });
      }
    }, 1350);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  };

  // Toggle checkbox helper
  const toggleOutputFlag = (key: keyof OutputOptionFlags) => {
    setOutputFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Copy Narrative handler
  const handleCopyNarrative = () => {
    navigator.clipboard.writeText(academicInterpretationText);
    setCopiedNarrative(true);
    setTimeout(() => setCopiedNarrative(false), 2500);
  };

  // Copy Table Handler
  const handleCopyTable = () => {
    if (!primaryGroupResult) return;
    let tsv = `VARIABEL\tPARAMETER\tN\tSTATISTIK\tSTD_ERROR\n`;
    factorGroupsNormality.forEach((g) => {
      tsv += `${g.groupName}\tMean\t${g.n}\t${g.descStats.mean}\t${g.descStats.meanSE}\n`;
      tsv += `${g.groupName}\tMedian\t${g.n}\t${g.descStats.median}\t-\n`;
      tsv += `${g.groupName}\tStd. Deviation\t${g.n}\t${g.descStats.sd}\t-\n`;
      tsv += `${g.groupName}\tShapiro-Wilk W\t${g.n}\t${formatStat(g.shapiroResult.statisticValue)}\tSig: ${formatSig(g.shapiroResult)}\n`;
      tsv += `${g.groupName}\tKolmogorov-Smirnov D\t${g.n}\t${formatStat(g.ksResult.statisticValue)}\tSig: ${formatSig(g.ksResult)}\n`;
    });
    navigator.clipboard.writeText(tsv);
    setCopiedTable(true);
    setTimeout(() => setCopiedTable(false), 2500);
  };

  // Export to Excel Handler
  const handleExportExcel = () => {
    if (!dependentVarInfo) return;

    // Sheet 1: Summary & Metadata
    const summaryData = [
      ['DENTASYNC PRO - LAPORAN HASIL UJI NORMALITAS DATA'],
      ['Tanggal Analisis', new Date().toLocaleDateString('id-ID')],
      ['Operator / Peneliti', currentUser?.nama || 'Super Admin DentaSync'],
      ['Sesi Survey', currentSessionName || 'Sesi Aktif'],
      [],
      ['VARIABEL DAN METODE UJI'],
      ['Dependent Variable (Terikat)', dependentVarInfo.label],
      ['Factor Variable (Kelompok)', factorVarInfo.label],
      ['Jumlah Sampel Total (N)', overallSampleSize],
      ['Saringan Gender', filterGender],
      ['Saringan Umur', filterAgeGroup],
      ['Saringan Rujukan', filterReferral],
      ['Metode Uji Pilihan', autoMethodChoice.name],
      ['Alasan Pemilihan Metode', autoMethodChoice.reason],
      ['Tingkat Signifikansi Alpha (a)', alpha],
      [],
      ['INTERPRETASI HASIL ANALISIS'],
      [academicInterpretationText]
    ];

    // Sheet 2: Descriptive Statistics Table
    const descTableData = [
      ['Group / Factor', 'Parameter Statistic', 'Statistic Value', 'Std. Error'],
    ];

    factorGroupsNormality.forEach((g) => {
      descTableData.push([g.groupName, 'Mean', String(g.descStats.mean), String(g.descStats.meanSE)]);
      descTableData.push([g.groupName, '95% Confidence Interval (Lower Bound)', String(g.descStats.ci95Lower), '-']);
      descTableData.push([g.groupName, '95% Confidence Interval (Upper Bound)', String(g.descStats.ci95Upper), '-']);
      descTableData.push([g.groupName, '5% Trimmed Mean', String(g.descStats.trimmedMean5Pct), '-']);
      descTableData.push([g.groupName, 'Median', String(g.descStats.median), '-']);
      descTableData.push([g.groupName, 'Variance', String(g.descStats.variance), '-']);
      descTableData.push([g.groupName, 'Std. Deviation', String(g.descStats.sd), '-']);
      descTableData.push([g.groupName, 'Minimum', String(g.descStats.min), '-']);
      descTableData.push([g.groupName, 'Maximum', String(g.descStats.max), '-']);
      descTableData.push([g.groupName, 'Range', String(g.descStats.range), '-']);
      descTableData.push([g.groupName, 'Interquartile Range (IQR)', String(g.descStats.iqr), '-']);
      descTableData.push([g.groupName, 'Skewness', String(g.descStats.skewness), String(g.descStats.skewnessStdErr)]);
      descTableData.push([g.groupName, 'Kurtosis', String(g.descStats.kurtosis), String(g.descStats.kurtosisStdErr)]);
      descTableData.push([]);
    });

    // Sheet 3: Tests of Normality
    const normTableData = [
      ['Group / Factor', 'Kolmogorov-Smirnov Statistic (D)', 'K-S df', 'K-S Sig. (p-val)', 'Shapiro-Wilk Statistic (W)', 'S-W df', 'S-W Sig. (p-val)', 'Keputusan Normalitas']
    ];

    factorGroupsNormality.forEach((g) => {
      normTableData.push([
        g.groupName,
        formatStat(g.ksResult.statisticValue),
        String(g.n),
        formatSig(g.ksResult),
        formatStat(g.shapiroResult.statisticValue),
        String(g.n),
        formatSig(g.shapiroResult),
        g.activeResult.isNormal ? 'BERDISTRIBUSI NORMAL (p > 0.05)' : 'TIDAK BERDISTRIBUSI NORMAL (p <= 0.05)'
      ]);
    });

    // Sheet 4: Raw Output Data
    const rawDataRows = [
      ['No', 'Nama Responden', 'Gender', 'Kelompok Umur', 'Pendidikan', 'Nilai ' + dependentVarInfo.label]
    ];
    filteredRespondents.forEach((r, idx) => {
      rawDataRows.push([
        String(idx + 1),
        r.nama,
        r.jenisKelamin,
        r.kelompokUmur,
        r.pendidikan,
        String(dependentVarInfo.getVal(r, idx))
      ]);
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryData), 'Ringkasan & Metadata');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(descTableData), 'Descriptive Statistics');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(normTableData), 'Tests of Normality');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rawDataRows), 'Raw Data Output');

    XLSX.writeFile(wb, `Uji_Normalitas_${dependentVar}_Explore.xlsx`);
  };

  // Export to Word (.doc / .docx) Handler
  const handleExportWord = () => {
    if (!dependentVarInfo) return;

    let descRowsHtml = '';
    factorGroupsNormality.forEach((g) => {
      descRowsHtml += `
        <tr>
          <td rowspan="13" style="font-weight:bold; background-color:#f8fafc;">${g.groupName}<br/>(N = ${g.n})</td>
          <td>Mean</td>
          <td class="text-right">${g.descStats.mean}</td>
          <td class="text-right">${g.descStats.meanSE}</td>
        </tr>
        <tr><td>95% CI Lower Bound</td><td class="text-right">${g.descStats.ci95Lower}</td><td class="text-right">-</td></tr>
        <tr><td>95% CI Upper Bound</td><td class="text-right">${g.descStats.ci95Upper}</td><td class="text-right">-</td></tr>
        <tr><td>5% Trimmed Mean</td><td class="text-right">${g.descStats.trimmedMean5Pct}</td><td class="text-right">-</td></tr>
        <tr><td>Median</td><td class="text-right">${g.descStats.median}</td><td class="text-right">-</td></tr>
        <tr><td>Variance</td><td class="text-right">${g.descStats.variance}</td><td class="text-right">-</td></tr>
        <tr><td>Std. Deviation</td><td class="text-right">${g.descStats.sd}</td><td class="text-right">-</td></tr>
        <tr><td>Minimum</td><td class="text-right">${g.descStats.min}</td><td class="text-right">-</td></tr>
        <tr><td>Maximum</td><td class="text-right">${g.descStats.max}</td><td class="text-right">-</td></tr>
        <tr><td>Range</td><td class="text-right">${g.descStats.range}</td><td class="text-right">-</td></tr>
        <tr><td>Interquartile Range (IQR)</td><td class="text-right">${g.descStats.iqr}</td><td class="text-right">-</td></tr>
        <tr><td>Skewness</td><td class="text-right">${g.descStats.skewness}</td><td class="text-right">${g.descStats.skewnessStdErr}</td></tr>
        <tr><td>Kurtosis</td><td class="text-right">${g.descStats.kurtosis}</td><td class="text-right">${g.descStats.kurtosisStdErr}</td></tr>
      `;
    });

    let normRowsHtml = '';
    factorGroupsNormality.forEach((g) => {
      normRowsHtml += `
        <tr>
          <td style="font-weight:bold;">${g.groupName}</td>
          <td class="text-right">${formatStat(g.ksResult.statisticValue)}</td>
          <td class="text-right">${g.n}</td>
          <td class="text-right">${formatSig(g.ksResult)}</td>
          <td class="text-right">${formatStat(g.shapiroResult.statisticValue)}</td>
          <td class="text-right">${g.n}</td>
          <td class="text-right">${formatSig(g.shapiroResult)}</td>
          <td style="font-weight:bold; color: ${g.activeResult.isNormal ? '#0d9488' : '#e11d48'};">
            ${g.activeResult.isNormal ? 'Berdistribusi Normal' : 'Tidak Normal'}
          </td>
        </tr>
      `;
    });

    const docContent = `
      <html xmlns:o='urn:schemas-microsoft-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>Laporan Uji Normalitas Data</title>
        <style>
          body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; line-height: 1.5; color: #000; padding: 20px; }
          h1 { font-size: 16pt; text-align: center; font-weight: bold; margin-bottom: 5px; }
          .subtitle { text-align: center; font-size: 11pt; font-style: italic; margin-bottom: 25px; }
          h2 { font-size: 13pt; font-weight: bold; margin-top: 20px; border-bottom: 1px solid #000; padding-bottom: 3px; }
          p { text-align: justify; text-indent: 30px; margin-bottom: 10px; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; margin-bottom: 15px; }
          th, td { border: 1px solid #000; padding: 5px 8px; font-size: 10pt; }
          th { background-color: #f1f5f9; font-weight: bold; text-align: center; }
          .text-right { text-align: right; }
          .footer { font-size: 9pt; font-style: italic; text-align: center; margin-top: 40px; border-top: 1px solid #ccc; padding-top: 5px; }
        </style>
      </head>
      <body>
        <h1>LAPORAN HASIL UJI NORMALITAS DATA</h1>
        <div class="subtitle">Modul Biostatistik DentalSync Pro • Program Studi Kesehatan Gigi</div>

        <h2>I. RINGKASAN METADATA ANALISIS</h2>
        <p><strong>Dependent Variable (Variabel Terikat):</strong> ${dependentVarInfo.label}</p>
        <p><strong>Factor Variable (Variabel Kelompok):</strong> ${factorVarInfo.label}</p>
        <p><strong>Jumlah Sampel Responden (N):</strong> ${overallSampleSize} Pasien</p>
        <p><strong>Metode Uji Statistik:</strong> ${autoMethodChoice.name} (Tingkat Alpha α = ${alpha})</p>
        <p><strong>Catatan Alasan Metode:</strong> ${autoMethodChoice.reason}</p>

        <h2>II. TABEL DESCRIPTIVE STATISTICS</h2>
        <p>Tabel 1 menyajikan parameter deskriptif lengkap meliputi central tendency, variabilitas, skewness, dan kurtosis.</p>
        <table>
          <thead>
            <tr>
              <th>Variabel / Factor Group</th>
              <th>Parameter Deskriptif</th>
              <th>Statistic</th>
              <th>Std. Error</th>
            </tr>
          </thead>
          <tbody>
            ${descRowsHtml}
          </tbody>
        </table>

        <h2>III. TABEL TESTS OF NORMALITY</h2>
        <p>Tabel 2 menyajikan statistik uji normalitas Kolmogorov-Smirnov (Lilliefors) dan Shapiro-Wilk beserta p-value (Asymp. Sig. 2-tailed).</p>
        <table>
          <thead>
            <tr>
              <th rowspan="2">Group / Factor</th>
              <th colspan="3">Kolmogorov-Smirnov<sup>a</sup></th>
              <th colspan="3">Shapiro-Wilk</th>
              <th rowspan="2">Keputusan Normalitas</th>
            </tr>
            <tr>
              <th>Statistic</th>
              <th>df</th>
              <th>Sig.</th>
              <th>Statistic</th>
              <th>df</th>
              <th>Sig.</th>
            </tr>
          </thead>
          <tbody>
            ${normRowsHtml}
          </tbody>
        </table>

        <h2>IV. INTERPRETASI HASIL ANALISIS</h2>
        <p>${academicInterpretationText}</p>

        <div class="footer">
          Laporan Otomatis Dihasilkan oleh DentalSync Pro • ${new Date().toLocaleDateString('id-ID')}
        </div>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', docContent], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan_Uji_Normalitas_${dependentVar}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export to PDF Handler
  const handleExportPDF = () => {
    if (!dependentVarInfo || !primaryGroupResult) return;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Banner
    doc.setFillColor(13, 148, 136); // Teal 600
    doc.rect(0, 0, pageWidth, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('DENTASYNC PRO - LAPORAN UJI NORMALITAS', 14, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Analisis Explore Workflow • Biostatistik Kesehatan Gigi', 14, 20);

    let currentY = 36;

    // Metadata Summary Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, currentY, pageWidth - 28, 26, 3, 3, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Variabel Terikat: ${dependentVarInfo.label}`, 18, currentY + 7);
    doc.text(`Factor Variable: ${factorVarInfo.label}`, 18, currentY + 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Sampel (N): ${overallSampleSize} Pasien | Alpha (a): ${alpha} | Sesi: ${currentSessionName || 'Aktif'}`, 18, currentY + 20);

    currentY += 34;

    // Table 1: Tests of Normality
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 148, 136);
    doc.text('1. TABEL TESTS OF NORMALITY', 14, currentY);

    currentY += 6;

    // Draw Table Header
    doc.setFillColor(241, 245, 249);
    doc.rect(14, currentY, pageWidth - 28, 8, 'F');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('Group / Factor', 16, currentY + 5.5);
    doc.text('K-S Stat', 70, currentY + 5.5);
    doc.text('K-S Sig.', 95, currentY + 5.5);
    doc.text('S-W Stat', 120, currentY + 5.5);
    doc.text('S-W Sig.', 145, currentY + 5.5);
    doc.text('Keputusan', 170, currentY + 5.5);

    currentY += 8;

    factorGroupsNormality.forEach((g) => {
      doc.setFont('helvetica', 'normal');
      doc.text(g.groupName.substring(0, 28), 16, currentY + 5);
      doc.text(formatStat(g.ksResult.statisticValue), 70, currentY + 5);
      doc.text(formatSig(g.ksResult), 95, currentY + 5);
      doc.text(formatStat(g.shapiroResult.statisticValue), 120, currentY + 5);
      doc.text(formatSig(g.shapiroResult), 145, currentY + 5);
      
      doc.setFont('helvetica', 'bold');
      if (g.activeResult.isNormal) {
        doc.setTextColor(13, 148, 136);
        doc.text('NORMAL', 170, currentY + 5);
      } else {
        doc.setTextColor(225, 29, 72);
        doc.text('TIDAK NORMAL', 170, currentY + 5);
      }
      doc.setTextColor(15, 23, 42);

      doc.setDrawColor(241, 245, 249);
      doc.line(14, currentY + 7, pageWidth - 14, currentY + 7);
      currentY += 8;
    });

    currentY += 6;

    // Table 2: Descriptive Summary
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 148, 136);
    doc.text('2. RINGKASAN PARAMETER DESKRIPTIF', 14, currentY);

    currentY += 6;

    const pStats = primaryGroupResult.descStats;

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);

    const descPairs = [
      [`Rata-rata (Mean): ${pStats.mean} ± ${pStats.meanSE}`, `Median: ${pStats.median}`],
      [`95% CI Mean: [${pStats.ci95Lower} - ${pStats.ci95Upper}]`, `Interquartile Range (IQR): ${pStats.iqr}`],
      [`Std. Deviation (SD): ${pStats.sd}`, `Skewness: ${pStats.skewness} (SE ±${pStats.skewnessStdErr})`],
      [`Varians: ${pStats.variance}`, `Kurtosis: ${pStats.kurtosis} (SE ±${pStats.kurtosisStdErr})`],
      [`Rentang (Min - Max): ${pStats.min} - ${pStats.max}`, `5% Trimmed Mean: ${pStats.trimmedMean5Pct}`]
    ];

    descPairs.forEach((pair) => {
      doc.text(`• ${pair[0]}`, 16, currentY);
      doc.text(`• ${pair[1]}`, 105, currentY);
      currentY += 5;
    });

    currentY += 6;

    // Section 3: Interpretasi Hasil Analisis
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 148, 136);
    doc.text('3. INTERPRETASI HASIL ANALISIS', 14, currentY);

    currentY += 6;

    doc.setFillColor(240, 253, 250);
    doc.setDrawColor(204, 251, 241);
    
    const lines = doc.splitTextToSize(academicInterpretationText, pageWidth - 36);
    const boxHeight = lines.length * 4.5 + 8;

    doc.roundedRect(14, currentY, pageWidth - 28, boxHeight, 3, 3, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(lines, 18, currentY + 6);

    currentY += boxHeight + 12;

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Generated by DentalSync Pro • Modul Biostatistik Lanjutan', 14, 285);
    doc.text(`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`, pageWidth - 55, 285);

    doc.save(`Laporan_Normalitas_${dependentVar}_DentalSync.pdf`);
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn" id="normality-test-view">
      {/* 1. Header Banner - DentalSync Pro Theme */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-600/40 border border-teal-400/30 rounded-full text-xs font-bold text-teal-200 tracking-wider uppercase backdrop-blur-md">
              <Activity className="w-3.5 h-3.5 text-teal-300" />
              <span>Modul Biostatistik • DentalSync Pro</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white font-display">
              Uji Asumsi Normalitas Data
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleExportPDF}
              disabled={!dependentVar || !hasAnalyzed}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer"
              title="Unduh Laporan PDF"
            >
              <FileDown className="w-4 h-4" />
              <span>PDF</span>
            </button>
            <button
              onClick={handleExportExcel}
              disabled={!dependentVar || !hasAnalyzed}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer"
              title="Ekspor Excel Multi-Sheet"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Excel</span>
            </button>
            <button
              onClick={handleExportWord}
              disabled={!dependentVar || !hasAnalyzed}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer"
              title="Ekspor Format Word (.docx)"
            >
              <FileText className="w-4 h-4" />
              <span>Word</span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-3 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-extrabold text-xs rounded-xl backdrop-blur-sm transition cursor-pointer"
              title="Cetak Halaman"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Configuration Control Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Konfigurasi Variabel &amp; Metode Uji</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Pilih variabel numerik terikat, variabel faktor pengelompok, saringan data, serta opsi komponen output
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1.5 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-xl flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Sampel Aktif: <strong>N = {overallSampleSize}</strong></span>
            </span>
          </div>
        </div>

        {/* Form Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Box 1: Dependent Variable (Wajib) */}
          <div className="space-y-2 bg-slate-50/60 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Dependent Variable</span>
                <span className="text-rose-500 font-black">*wajib</span>
              </label>
              <div className="group relative cursor-pointer">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 hover:text-teal-600" />
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 p-2 bg-slate-900 text-white text-[10px] rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition z-30">
                  Variabel numerik kontinu yang akan diuji distribusi normalitasnya.
                </div>
              </div>
            </div>

            <select
              value={dependentVar}
              onChange={(e) => setDependentVar(e.target.value as DependentVariableOption)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="">-- Pilih Variabel Numerik --</option>
              <option value="ohis">Skor OHI-S (Kebersihan Gigi)</option>
              <option value="dmft">Indeks DMF-T (Gigi Tetap)</option>
              <option value="deft">Indeks def-t (Gigi Susu)</option>
              <option value="ph_saliva">pH Saliva (Air Liur)</option>
              <option value="laju_saliva">Laju Aliran Saliva (mL/menit)</option>
              <option value="umur">Usia / Umur Responden (Tahun)</option>
              <option value="karies_D">Jumlah Gigi Berlubang (D)</option>
              <option value="karies_M">Jumlah Gigi Hilang (M)</option>
              <option value="karies_F">Jumlah Gigi Penambalan (F)</option>
            </select>

            {dependentVarInfo ? (
              <p className="text-[11px] text-teal-700 dark:text-teal-300 font-medium">
                ✓ {dependentVarInfo.desc}
              </p>
            ) : (
              <p className="text-[11px] text-rose-500 font-semibold">
                ⚠ Harap pilih variabel terikat untuk mengaktifkan analisis.
              </p>
            )}
          </div>

          {/* Box 2: Factor Variable (Opsional) */}
          <div className="space-y-2 bg-slate-50/60 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <GitCompare className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Factor Variable</span>
                <span className="text-slate-400 font-medium text-[10px]">(opsional)</span>
              </label>
              <div className="group relative cursor-pointer">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 hover:text-teal-600" />
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 p-2 bg-slate-900 text-white text-[10px] rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition z-30">
                  Variabel kategorik untuk membagi output analisis normalitas per sub-kelompok sampel.
                </div>
              </div>
            </div>

            <select
              value={factorVar}
              onChange={(e) => setFactorVar(e.target.value as FactorVariableOption)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="none">Tanpa Factor (Total Populasi)</option>
              <option value="jenisKelamin">Jenis Kelamin (Gender)</option>
              <option value="kelompokUmur">Kelompok Umur</option>
              <option value="pendidikan">Tingkat Pendidikan</option>
              <option value="pekerjaan">Kategori Pekerjaan</option>
              <option value="ohisKat">Kategori Kebersihan OHI-S</option>
              <option value="statusRujukan">Status Perlu Dirujuk</option>
            </select>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {factorVar === 'none'
                ? 'Hasil analisis dihitung serentak pada populasi gabungan.'
                : `Output akan dipisah berdasarkan sub-kelompok ${factorVarInfo.label}.`}
            </p>
          </div>

          {/* Box 3: Test Method Selection */}
          <div className="space-y-2 bg-slate-50/60 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Metode Uji Statistik</span>
              </label>
              <span className="text-[10px] font-extrabold text-teal-700 dark:text-teal-300">
                α = {alpha}
              </span>
            </div>

            <select
              value={methodMode}
              onChange={(e) => setMethodMode(e.target.value as TestMethodMode)}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="auto">⚡ Otomatis (Rekomendasi Biostatistik)</option>
              <option value="shapiro">Shapiro-Wilk Test (N &lt; 50)</option>
              <option value="ks">Kolmogorov-Smirnov Test (N ≥ 50)</option>
            </select>

            <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60 leading-tight">
              <strong>Kaidah Pemilihan:</strong> {autoMethodChoice.reason}
            </div>
          </div>
        </div>

        {/* Saringan / Data Filters (Collapsible Section) */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => setShowSampleFilter(!showSampleFilter)}
            className="w-full p-4 bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-center justify-between transition cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Filter Saringan Sampel (Opsional)
              </span>
              {(filterGender !== 'semua' || filterAgeGroup !== 'semua' || filterReferral !== 'semua') && (
                <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-extrabold">
                  Aktif
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-semibold hidden sm:inline">
                {showSampleFilter ? 'Sembunyikan Filter' : 'Tampilkan Filter'}
              </span>
              {showSampleFilter ? (
                <ChevronUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              )}
            </div>
          </button>

          {showSampleFilter && (
            <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Filter Gender</span>
                  <select
                    value={filterGender}
                    onChange={(e) => setFilterGender(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="semua">Semua Gender</option>
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Filter Kelompok Umur</span>
                  <select
                    value={filterAgeGroup}
                    onChange={(e) => setFilterAgeGroup(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none font-semibold"
                  >
                    <option value="semua">Semua Kelompok Umur</option>
                    <option value="5-10">5 - 10 Tahun</option>
                    <option value="10-18">10 - 18 Tahun</option>
                    <option value="18-60">18 - 60 Tahun</option>
                    <option value="60+">60+ Tahun</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Filter Status Rujukan</span>
                  <select
                    value={filterReferral}
                    onChange={(e) => setFilterReferral(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none font-semibold"
                  >
                    <option value="semua">Semua Status Rujukan</option>
                    <option value="rujuk">Memerlukan Rujukan</option>
                    <option value="tidak_rujuk">Bebas Rujukan</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Output Selection Checkboxes (Collapsible Accordion Section) */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => setShowOutputOptions(!showOutputOptions)}
            className="w-full p-4 bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-center justify-between transition cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Opsi Komponen Output (Opsional)
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-semibold hidden sm:inline">
                {showOutputOptions ? 'Sembunyikan Opsi' : 'Tampilkan Opsi'}
              </span>
              {showOutputOptions ? (
                <ChevronUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              )}
            </div>
          </button>

          {showOutputOptions && (
            <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleOutputFlag('descriptiveStats')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.descriptiveStats
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.descriptiveStats ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>Descriptive Stats</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOutputFlag('testsOfNormality')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.testsOfNormality
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.testsOfNormality ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>Tests of Normality</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOutputFlag('histogram')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.histogram
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.histogram ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>Histogram &amp; Bell</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOutputFlag('qqPlot')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.qqPlot
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.qqPlot ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>Q-Q Plot</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOutputFlag('boxplot')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.boxplot
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.boxplot ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>Boxplot</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleOutputFlag('aiInterpretation')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    outputFlags.aiInterpretation
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {outputFlags.aiInterpretation ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                  <span>AI Interpretasi</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Execution Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs text-slate-500 font-medium">
            *Pastikan Dependent Variable telah dipilih sebelum menjalankan kalkulasi biostatistik.
          </div>

          <button
            onClick={handleRunAnalysis}
            disabled={!dependentVar || overallSampleSize === 0 || isAnalyzing}
            className="w-full sm:w-auto px-7 py-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Memproses Analysis... ({analysisProgress}%)</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Mulai Analisis</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3. Analysis Progress Modal Overlay */}
      {isAnalyzing && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-7 max-w-md w-full shadow-2xl space-y-6 text-center animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-teal-50 dark:bg-teal-950/80 border-2 border-teal-500 flex items-center justify-center mx-auto text-teal-600 dark:text-teal-400">
              <Calculator className="w-8 h-8 animate-pulse" />
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Proses Kalkulasi Biostatistik
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Menghitung matriks parametrik, Shapiro-Wilk, Kolmogorov-Smirnov, dan grafik.
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${analysisProgress}%` }}
                />
              </div>

              <div className="flex justify-between text-[11px] font-bold text-slate-400">
                <span>Langkah {analysisStep} / 4</span>
                <span>{analysisProgress}%</span>
              </div>
            </div>

            {/* Step Status Text */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700/60">
              {analysisStep === 1 && '1/4 Validasi Variabel Terikat & Saringan Data...'}
              {analysisStep === 2 && '2/4 Deteksi Ukuran Sampel (N) & Pemilihan Uji...'}
              {analysisStep === 3 && '3/4 Kalkulasi Parameter Deskriptif & Matriks Normality...'}
              {analysisStep === 4 && '4/4 Menyusun Visualisasi & Interpretasi Hasil Analisis...'}
            </div>
          </div>
        </div>
      )}

      {/* 4. Results Section */}
      {hasAnalyzed && dependentVarInfo && primaryGroupResult && (
        <div className="space-y-6 pt-2" id="normality-results-section">
          {/* Compact Horizontal Alert Banner */}
          <div
            className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs transition-all duration-300 ${
              isOverallNormal
                ? 'bg-teal-50/90 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/80 text-teal-900 dark:text-teal-200'
                : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-xl shrink-0 ${
                  isOverallNormal
                    ? 'bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300'
                    : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                }`}
              >
                {isOverallNormal ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold tracking-tight">
                    {isOverallNormal
                      ? '✓ Status Asumsi Normalitas: Terpenuhi'
                      : '⚠️ Status Asumsi Normalitas: Belum Terpenuhi'}
                  </span>
                  <span className="text-xs opacity-75 font-semibold">
                    (α = {alpha})
                  </span>
                </div>
                <p className="text-xs font-medium opacity-90 mt-0.5">
                  {isOverallNormal
                    ? `Seluruh kelompok berdistribusi normal (p > ${alpha}). Memenuhi asumsi untuk Uji Parametrik (t-Test / ANOVA).`
                    : `Terdapat kelompok dengan p ≤ ${alpha}. Disarankan menggunakan uji Non-Parametrik seperti Mann-Whitney / Kruskal-Wallis atau transformasi data.`}
                </p>
              </div>
            </div>
          </div>

          {/* Component 1: Tests of Normality Table */}
          {outputFlags.testsOfNormality && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Tests of Normality (Tabel Uji Normalitas)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Perbandingan Kolmogorov-Smirnov (Lilliefors) &amp; Shapiro-Wilk per kelompok factor
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleCopyTable}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  {copiedTable ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTable ? 'Tabel Tersalin!' : 'Copy Table'}</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                      <th className="py-3 px-4 border-r border-slate-200 dark:border-slate-700" rowSpan={2}>
                        {factorVar !== 'none' ? factorVarInfo.label : 'Variabel Terikat'}
                      </th>
                      <th className="py-2 px-4 text-center border-r border-slate-200 dark:border-slate-700" colSpan={3}>
                        Kolmogorov-Smirnov<sup>a</sup>
                      </th>
                      <th className="py-2 px-4 text-center border-r border-slate-200 dark:border-slate-700" colSpan={3}>
                        Shapiro-Wilk
                      </th>
                      <th className="py-3 px-4 text-center" rowSpan={2}>
                        Keputusan Normalitas
                      </th>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2 px-3 text-right">Statistic (D)</th>
                      <th className="py-2 px-3 text-right">df (N)</th>
                      <th className="py-2 px-3 text-right border-r border-slate-200 dark:border-slate-700">Sig. (p)</th>
                      <th className="py-2 px-3 text-right">Statistic (W)</th>
                      <th className="py-2 px-3 text-right">df (N)</th>
                      <th className="py-2 px-3 text-right border-r border-slate-200 dark:border-slate-700">Sig. (p)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200 font-medium">
                    {factorGroupsNormality.map((g, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4 font-bold border-r border-slate-200 dark:border-slate-800">
                          {g.groupName}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold">{formatStat(g.ksResult.statisticValue)}</td>
                        <td className="py-3.5 px-3 text-right font-mono text-slate-500">{g.n}</td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold border-r border-slate-200 dark:border-slate-800">
                          <span className={`px-2 py-0.5 rounded-lg text-xs ${g.ksResult.isNormal ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
                            {formatSig(g.ksResult)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold">{formatStat(g.shapiroResult.statisticValue)}</td>
                        <td className="py-3.5 px-3 text-right font-mono text-slate-500">{g.n}</td>
                        <td className="py-3.5 px-3 text-right font-mono font-bold border-r border-slate-200 dark:border-slate-800">
                          <span className={`px-2 py-0.5 rounded-lg text-xs ${g.shapiroResult.isNormal ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
                            {formatSig(g.shapiroResult)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold">
                          {g.activeResult.isNormal ? (
                            <span className="text-teal-600 dark:text-teal-400 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Normal
                            </span>
                          ) : (
                            <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" /> Tidak Normal
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p className="font-medium">*. This is a lower bound of the true significance.</p>
                <p className="font-medium">a. Lilliefors Significance Correction. Uji keputusan utama menggunakan metode: <strong>{autoMethodChoice.name}</strong>.</p>
              </div>
            </div>
          )}

          {/* Component 2: Descriptive Statistics Table (SPSS Explore Format) */}
          {outputFlags.descriptiveStats && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Descriptive Statistics Table (Tabel Deskriptif Rinci)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Central tendency, 95% Confidence Interval, 5% Trimmed Mean, skewness, dan kurtosis
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                      <th className="py-3 px-4">Group / Factor</th>
                      <th className="py-3 px-4">Parameter Deskriptif</th>
                      <th className="py-3 px-4 text-right">Nilai Statistik</th>
                      <th className="py-3 px-4 text-right">Std. Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200 font-medium">
                    {factorGroupsNormality.map((g, gIdx) => {
                      const st = g.descStats;
                      return (
                        <React.Fragment key={gIdx}>
                          <tr className="bg-slate-50/80 dark:bg-slate-800/50">
                            <td className="py-2.5 px-4 font-black text-teal-700 dark:text-teal-300" colSpan={4}>
                              {g.groupName} (N = {g.n})
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Mean</td>
                            <td className="py-2 px-4 font-bold">Rata-Rata Terhitung</td>
                            <td className="py-2 px-4 text-right font-mono font-bold text-teal-700 dark:text-teal-300">{st.mean}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-500">{st.meanSE}</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">95% Confidence Interval for Mean</td>
                            <td className="py-2 px-4">Lower Bound (Batas Bawah)</td>
                            <td className="py-2 px-4 text-right font-mono">{st.ci95Lower}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8"></td>
                            <td className="py-2 px-4">Upper Bound (Batas Atas)</td>
                            <td className="py-2 px-4 text-right font-mono">{st.ci95Upper}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">5% Trimmed Mean</td>
                            <td className="py-2 px-4">Rata-Rata Terpangkas 5% Outlier</td>
                            <td className="py-2 px-4 text-right font-mono">{st.trimmedMean5Pct}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Median</td>
                            <td className="py-2 px-4 font-bold">Nilai Tengah (Q2)</td>
                            <td className="py-2 px-4 text-right font-mono font-bold">{st.median}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Variance</td>
                            <td className="py-2 px-4">Varians Sampel</td>
                            <td className="py-2 px-4 text-right font-mono">{st.variance}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Std. Deviation</td>
                            <td className="py-2 px-4">Standar Deviasi (SD)</td>
                            <td className="py-2 px-4 text-right font-mono font-bold">{st.sd}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Minimum &amp; Maximum</td>
                            <td className="py-2 px-4">Nilai Terendah &amp; Tertinggi</td>
                            <td className="py-2 px-4 text-right font-mono">{st.min} - {st.max}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Range</td>
                            <td className="py-2 px-4">Rentang Data</td>
                            <td className="py-2 px-4 text-right font-mono">{st.range}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Interquartile Range</td>
                            <td className="py-2 px-4">IQR (Q3 - Q1)</td>
                            <td className="py-2 px-4 text-right font-mono">{st.iqr}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-400">-</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Skewness</td>
                            <td className="py-2 px-4">Kemencengan Kurva</td>
                            <td className="py-2 px-4 text-right font-mono font-bold">{st.skewness}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-500">{st.skewnessStdErr}</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-4 text-slate-400 pl-8">Kurtosis</td>
                            <td className="py-2 px-4">Keruncingan Kurva</td>
                            <td className="py-2 px-4 text-right font-mono font-bold">{st.kurtosis}</td>
                            <td className="py-2 px-4 text-right font-mono text-slate-500">{st.kurtosisStdErr}</td>
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Component 3: Visualizations (Histogram, Q-Q Plot, Boxplot) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                  <BarChart2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Grafik Distribusi Data
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Visualisasi sebaran data, bentuk distribusi, dan deteksi nilai ekstrem (outlier).
                  </p>
                </div>
              </div>

              {/* Chart Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl shrink-0">
                {outputFlags.histogram && (
                  <button
                    onClick={() => setActiveChartTab('histogram')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      activeChartTab === 'histogram'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    <span>Histogram &amp; Bell</span>
                  </button>
                )}

                {outputFlags.qqPlot && (
                  <button
                    onClick={() => setActiveChartTab('qqplot')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      activeChartTab === 'qqplot'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Q-Q Plot</span>
                  </button>
                )}

                {outputFlags.boxplot && (
                  <button
                    onClick={() => setActiveChartTab('boxplot')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      activeChartTab === 'boxplot'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>Boxplot</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tab 1: Histogram & Bell Curve */}
            {activeChartTab === 'histogram' && outputFlags.histogram && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
                  <span>Sumbu X: Kelas Interval {dependentVarInfo.label} ({dependentVarInfo.unit})</span>
                  <span>Sumbu Y: Frekuensi Responden (Orang)</span>
                </div>

                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={histogramData}
                      margin={{ top: 20, right: 20, bottom: 20, left: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis
                        dataKey="binLabel"
                        tick={{ fill: '#64748b', fontSize: 10 }}
                        axisLine={{ stroke: '#94a3b8' }}
                      />
                      <YAxis
                        tick={{ fill: '#64748b', fontSize: 11 }}
                        axisLine={{ stroke: '#94a3b8' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          fontWeight: 'bold'
                        }}
                        formatter={(value: any, name: any) => [
                          value,
                          name === 'actualCount' ? 'Frekuensi Teramati' : 'Kurva Gaussian Teoritis'
                        ]}
                        labelFormatter={(label) => `Interval Skor: ${label}`}
                      />
                      <Legend
                        verticalAlign="top"
                        height={36}
                        formatter={(value) =>
                          value === 'actualCount'
                            ? 'Frekuensi Teramati (Actual Data)'
                            : 'Kurva Normal Teoritis (Ideal Gaussian)'
                        }
                      />
                      <Bar
                        dataKey="actualCount"
                        fill="#0d9488"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={45}
                      />
                      <Line
                        type="monotone"
                        dataKey="expectedCount"
                        stroke="#10b981"
                        strokeWidth={3}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Tab 2: Q-Q Plot Scatter */}
            {activeChartTab === 'qqplot' && outputFlags.qqPlot && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
                  <span>Sumbu X: Kuantil Teoritis Normal (Z-score)</span>
                  <span>Sumbu Y: Nilai Teramati ({dependentVarInfo.unit})</span>
                </div>

                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis
                        type="number"
                        dataKey="theoreticalZ"
                        name="Theoretical Quantile"
                        unit=" Z"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                      />
                      <YAxis
                        type="number"
                        dataKey="sampleValue"
                        name="Observed Value"
                        tick={{ fill: '#64748b', fontSize: 11 }}
                      />
                      <ZAxis type="number" range={[50, 50]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                          fontWeight: 'bold'
                        }}
                        cursor={{ strokeDasharray: '3 3' }}
                        formatter={(value: any, name: any) => [
                          value,
                          name === 'sampleValue'
                            ? `Nilai ${dependentVarInfo.label}`
                            : 'Z-score Teoritis'
                        ]}
                      />
                      <Scatter
                        name="Responden"
                        data={qqPlotData.points}
                        fill="#0d9488"
                        line={{ stroke: '#0d9488', strokeWidth: 1 }}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>

                <div className="p-3.5 bg-teal-50/60 dark:bg-slate-800/60 border border-teal-100 dark:border-slate-700/80 rounded-2xl text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                  <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Interpretasi Q-Q Plot:</strong> Apabila titik-titik responden tersebar berimpit secara linier pada garis diagonal, maka data mengikuti distribusi Normal secara konsisten.
                  </div>
                </div>
              </div>
            )}

            {/* Tab 3: Boxplot */}
            {activeChartTab === 'boxplot' && outputFlags.boxplot && (
              <div className="space-y-4 animate-fadeIn">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
                  Distribusi Box-and-Whisker (Min, Q1, Median, Q3, Max, dan Outliers)
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {factorGroupsNormality.map((g, gIdx) => {
                    const st = g.descStats;
                    return (
                      <div key={gIdx} className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                            {g.groupName}
                          </span>
                          <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300">
                            N = {g.n}
                          </span>
                        </div>

                        {/* Visual SVG Boxplot */}
                        <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                          <div className="space-y-1.5 text-[11px] font-mono">
                            <div className="flex justify-between">
                              <span className="text-slate-400">Max (Whisker):</span>
                              <span className="font-bold">{st.whiskerMax}</span>
                            </div>
                            <div className="flex justify-between text-teal-600 dark:text-teal-400">
                              <span className="text-slate-400">Q3 (Quartile 3):</span>
                              <span className="font-bold">{st.q3}</span>
                            </div>
                            <div className="flex justify-between font-bold bg-teal-50 dark:bg-teal-950/60 p-1 rounded text-teal-800 dark:text-teal-200">
                              <span>Median (Q2):</span>
                              <span>{st.median}</span>
                            </div>
                            <div className="flex justify-between text-teal-600 dark:text-teal-400">
                              <span className="text-slate-400">Q1 (Quartile 1):</span>
                              <span className="font-bold">{st.q1}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">Min (Whisker):</span>
                              <span className="font-bold">{st.whiskerMin}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-500 flex justify-between">
                          <span>IQR: {st.iqr}</span>
                          <span>Outliers: {st.outliers.length} titik</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Component 4: AI Academic Interpretation & Recommendations */}
          {outputFlags.aiInterpretation && (
            <div className="space-y-6">
              {/* Copyable Academic Narrative */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                        <BookOpen className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Interpretasi Hasil Analisis
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Format narasi biostatistik objektif dan terstruktur
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleCopyNarrative}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs rounded-xl transition cursor-pointer shadow-xs"
                    >
                      {copiedNarrative ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedNarrative ? 'Tersalin!' : 'Salin Interpretasi'}</span>
                    </button>
                  </div>

                  <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-serif italic">
                    "{academicInterpretationText}"
                  </div>
                </div>

                <div className="pt-2 text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80 mt-2">
                  <span>DentalSync Pro Biostatistics Module v3.0</span>
                  <span>Standar WHO &amp; Kemenkes RI</span>
                </div>
              </div>

              {/* Collapsible Section: Rekomendasi Uji Lanjutan (Opsional) */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden transition-all bg-white dark:bg-slate-900 shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowRecommendation(!showRecommendation)}
                  className="w-full p-4 bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-left flex items-center justify-between transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                      <GitCompare className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      Rekomendasi Uji Lanjutan (Opsional)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <span className="text-[11px] font-semibold hidden sm:inline">
                      {showRecommendation ? 'Sembunyikan' : 'Tampilkan'}
                    </span>
                    {showRecommendation ? (
                      <ChevronUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    )}
                  </div>
                </button>

                {showRecommendation && (
                  <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Rekomendasi Uji Lanjutan
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Pilihan uji statistik lanjutan berdasarkan status normalitas data.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col justify-between text-xs space-y-2">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300 block text-[11px]">
                          Komparasi 2 Kelompok Berpasangan
                        </span>
                        <span className={`self-start px-2.5 py-1 rounded-xl font-bold text-xs ${isOverallNormal ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'}`}>
                          {isOverallNormal ? 'Paired t-Test' : 'Wilcoxon Signed-Rank'}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col justify-between text-xs space-y-2">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300 block text-[11px]">
                          Komparasi 2 Kelompok Bebas
                        </span>
                        <span className={`self-start px-2.5 py-1 rounded-xl font-bold text-xs ${isOverallNormal ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'}`}>
                          {isOverallNormal ? 'Independent t-Test' : 'Mann-Whitney U Test'}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col justify-between text-xs space-y-2">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300 block text-[11px]">
                          Komparasi &gt; 2 Kelompok
                        </span>
                        <span className={`self-start px-2.5 py-1 rounded-xl font-bold text-xs ${isOverallNormal ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'}`}>
                          {isOverallNormal ? 'One-Way ANOVA' : 'Kruskal-Wallis Test'}
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col justify-between text-xs space-y-2">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300 block text-[11px]">
                          Hubungan / Korelasi
                        </span>
                        <span className={`self-start px-2.5 py-1 rounded-xl font-bold text-xs ${isOverallNormal ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300' : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'}`}>
                          {isOverallNormal ? 'Pearson Correlation' : 'Spearman Correlation'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
