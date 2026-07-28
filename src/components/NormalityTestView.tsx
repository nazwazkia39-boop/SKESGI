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
  ArrowRight,
  PieChart
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import { 
  calculateDescriptiveStats, 
  shapiroWilkTest, 
  kolmogorovSmirnovTest, 
  calculateHistogramAndBellCurve, 
  calculateQQPlotPoints,
  NormalityTestResult,
  DescriptiveStats
} from '../lib/normalityEngine';
import * as XLSX from 'xlsx';

interface NormalityTestViewProps {
  respondents: RespondentData[];
  currentUser?: UserProfile | null;
  currentSessionName?: string;
}

type VariableOption = 
  | 'dmft' 
  | 'deft' 
  | 'ohis' 
  | 'karies' 
  | 'dicabut' 
  | 'karies_D' 
  | 'karies_M' 
  | 'karies_F' 
  | 'umur';

type TestMethodMode = 'auto' | 'shapiro' | 'ks' | 'both';

export default function NormalityTestView({
  respondents,
  currentUser,
  currentSessionName
}: NormalityTestViewProps) {
  // State configuration
  const [selectedVar, setSelectedVar] = useState<VariableOption>('dmft');
  const [methodMode, setMethodMode] = useState<TestMethodMode>('auto');
  const [alpha, setAlpha] = useState<number>(0.05);

  // Filters
  const [filterAgeGroup, setFilterAgeGroup] = useState<string>('semua');
  const [filterGender, setFilterGender] = useState<string>('semua');
  const [filterSession, setFilterSession] = useState<boolean>(false);

  // Active chart tab
  const [activeChartTab, setActiveChartTab] = useState<'histogram' | 'qqplot'>('histogram');

  // Copy narrative feedback
  const [copiedNarrative, setCopiedNarrative] = useState<boolean>(false);

  // Filtered respondents dataset
  const filteredRespondents = useMemo(() => {
    return respondents.filter((r) => {
      if (filterAgeGroup !== 'semua' && r.kelompokUmur !== filterAgeGroup) return false;
      if (filterGender !== 'semua' && r.jenisKelamin !== filterGender) return false;
      return true;
    });
  }, [respondents, filterAgeGroup, filterGender]);

  // Extract numeric array for selected variable
  const variableDetails = useMemo(() => {
    switch (selectedVar) {
      case 'dmft':
        return {
          label: 'Indeks DMF-T (Gigi Tetap)',
          unit: 'skor/gigi',
          desc: 'Total gigi tetap yang mengalami karies (D), dicabut (M), atau ditambal (F).',
          values: filteredRespondents.map((r) => r.dmft ?? 0)
        };
      case 'deft':
        return {
          label: 'Indeks def-t (Gigi Susu)',
          unit: 'skor/gigi',
          desc: 'Total gigi susu yang mengalami karies (d), dicabut (e), atau ditambal (f).',
          values: filteredRespondents.map((r) => r.deft ?? 0)
        };
      case 'ohis':
        return {
          label: 'Skor OHI-S (Kebersihan Gigi)',
          unit: 'skor OHI-S',
          desc: 'Oral Hygiene Index Simplified (Debris Index + Calculus Index).',
          values: filteredRespondents
            .map((r) => r.ohis?.ohisScore)
            .filter((val): val is number => val !== undefined && val !== null)
        };
      case 'karies':
        return {
          label: 'Jumlah Total Karies (D + d)',
          unit: 'gigi berlubang',
          desc: 'Jumlah akumulasi gigi berlubang baik pada gigi tetap (D) maupun gigi susu (d).',
          values: filteredRespondents.map(
            (r) => (r.gigiTetap?.karies || 0) + (r.gigiSulung?.karies || 0)
          )
        };
      case 'dicabut':
        return {
          label: 'Jumlah Gigi Dicabut (M + e)',
          unit: 'gigi dicabut',
          desc: 'Jumlah akumulasi gigi yang telah dicabut karena karies pada gigi tetap (M) & susu (e).',
          values: filteredRespondents.map(
            (r) => (r.gigiTetap?.dicabutKaries || 0) + (r.gigiSulung?.dicabutKaries || 0)
          )
        };
      case 'karies_D':
        return {
          label: 'Jumlah Gigi Berlubang Tetap (Decayed - D)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap berlubang aktif yang membutuhkan perawatan penambalan/perawatan saluran akar.',
          values: filteredRespondents.map((r) => r.gigiTetap?.karies || 0)
        };
      case 'karies_M':
        return {
          label: 'Jumlah Gigi Hilang Tetap (Missing - M)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap yang hilang atau dicabut akibat komplikasi karies gigi.',
          values: filteredRespondents.map((r) => r.gigiTetap?.dicabutKaries || 0)
        };
      case 'karies_F':
        return {
          label: 'Jumlah Gigi Penambalan Tetap (Filled - F)',
          unit: 'gigi',
          desc: 'Jumlah gigi tetap yang sudah ditambal dengan baik dan bebas karies sekunder.',
          values: filteredRespondents.map((r) => r.gigiTetap?.tumpatanTanpaKaries || 0)
        };
      case 'umur':
        return {
          label: 'Usia / Umur Responden',
          unit: 'tahun',
          desc: 'Distribusi umur seluruh pasien/responden survei dalam satuan tahun.',
          values: filteredRespondents.map((r) => r.umur || 0)
        };
      default:
        return {
          label: 'Indeks DMF-T',
          unit: 'skor',
          desc: 'Indeks DMF-T',
          values: filteredRespondents.map((r) => r.dmft ?? 0)
        };
    }
  }, [selectedVar, filteredRespondents]);

  const rawDataValues = variableDetails.values;
  const sampleSize = rawDataValues.length;

  // Calculate descriptive statistics
  const descStats: DescriptiveStats = useMemo(() => {
    return calculateDescriptiveStats(rawDataValues);
  }, [rawDataValues]);

  // Determine active method automatically or manually
  const selectedMethod: 'shapiro_wilk' | 'kolmogorov_smirnov' = useMemo(() => {
    if (methodMode === 'shapiro') return 'shapiro_wilk';
    if (methodMode === 'ks') return 'kolmogorov_smirnov';
    // 'auto' mode selection rule:
    return sampleSize <= 50 ? 'shapiro_wilk' : 'kolmogorov_smirnov';
  }, [methodMode, sampleSize]);

  // Compute Shapiro-Wilk & Kolmogorov-Smirnov test results
  const shapiroResult: NormalityTestResult = useMemo(() => {
    return shapiroWilkTest(rawDataValues, alpha);
  }, [rawDataValues, alpha]);

  const ksResult: NormalityTestResult = useMemo(() => {
    return kolmogorovSmirnovTest(rawDataValues, alpha);
  }, [rawDataValues, alpha]);

  // Primary active test result
  const activeTestResult: NormalityTestResult = useMemo(() => {
    return selectedMethod === 'shapiro_wilk' ? shapiroResult : ksResult;
  }, [selectedMethod, shapiroResult, ksResult]);

  // Calculate histogram and Bell Curve data
  const histogramData = useMemo(() => {
    return calculateHistogramAndBellCurve(rawDataValues, 10);
  }, [rawDataValues]);

  // Calculate Q-Q plot data
  const qqPlotData = useMemo(() => {
    const names = filteredRespondents.map((r) => r.nama);
    return calculateQQPlotPoints(rawDataValues, names);
  }, [rawDataValues, filteredRespondents]);

  // Narrative text generator for journal/skripsi/report
  const academicNarrative = useMemo(() => {
    const varName = variableDetails.label;
    const testTitle = activeTestResult.testName;
    const statSymbol = activeTestResult.statisticName;
    const statVal = activeTestResult.statisticValue.toFixed(4);
    const pVal = activeTestResult.pValue.toFixed(4);
    const isNorm = activeTestResult.isNormal;

    return (
      `Pengujian normalitas data dilakukan pada variabel ${varName} terhadap N = ${sampleSize} responden ` +
      `menggunakan uji ${testTitle}. Berdasarkan analisis biostatistik, diperoleh nilai statistik uji ${statSymbol} = ${statVal} ` +
      `dengan p-value = ${pVal} (α = ${alpha}). ` +
      (isNorm
        ? `Karena p-value (${pVal}) > ${alpha}, maka hipotesis nol (H0) DITERIMA. Hal ini menunjukkan bahwa variabel ${varName} BERDISTRIBUSI NORMAL. Oleh karena itu, pengolahan data inferensial selanjutnya direkomendasikan menggunakan UJI PARAMETRIK (seperti Paired t-test, Independent Sample t-test, One-Way ANOVA, atau Pearson Correlation).`
        : `Karena p-value (${pVal}) ≤ ${alpha}, maka hipotesis nol (H0) DITOLAK. Hal ini menunjukkan bahwa variabel ${varName} TIDAK BERDISTRIBUSI NORMAL. Oleh karena itu, pengolahan data inferensial selanjutnya direkomendasikan menggunakan UJI NON-PARAMETRIK (seperti Mann-Whitney U Test, Wilcoxon Signed-Rank Test, Kruskal-Wallis, atau Spearman Rank Correlation).`)
    );
  }, [variableDetails, activeTestResult, sampleSize, alpha]);

  // Handler copy narrative
  const handleCopyNarrative = () => {
    navigator.clipboard.writeText(academicNarrative);
    setCopiedNarrative(true);
    setTimeout(() => setCopiedNarrative(false), 3000);
  };

  // Handler export to Excel
  const handleExportExcel = () => {
    const wsData = [
      ['HASIL UJI NORMALITAS DATA - DENTASYNC PRO'],
      ['Tanggal Cetak', new Date().toLocaleDateString('id-ID')],
      ['Petugas/Operator', currentUser?.nama || 'Sistem DentaSync'],
      ['Variabel Teruji', variableDetails.label],
      ['Jumlah Sampel (N)', sampleSize],
      ['Tingkat Alpha (α)', alpha],
      [],
      ['PARAMETER DESKRIPTIF'],
      ['Rata-rata (Mean)', descStats.mean],
      ['Standar Deviasi (SD)', descStats.sd],
      ['Varians', descStats.variance],
      ['Median', descStats.median],
      ['IQR (Interquartile Range)', descStats.iqr],
      ['Nilai Minimum', descStats.min],
      ['Nilai Maksimum', descStats.max],
      ['Skewness (Kemencengan)', descStats.skewness],
      ['Std Error Skewness', descStats.skewnessStdErr],
      ['Kurtosis (Keruncingan)', descStats.kurtosis],
      ['Std Error Kurtosis', descStats.kurtosisStdErr],
      [],
      ['HASIL UJI STATISTIK SHAPIRO-WILK'],
      ['Statistik W', shapiroResult.statisticValue],
      ['p-value (Sig.)', shapiroResult.pValue],
      ['Keputusan Normality', shapiroResult.isNormal ? 'Normal (p > 0.05)' : 'Tidak Normal (p <= 0.05)'],
      [],
      ['HASIL UJI STATISTIK KOLMOGOROV-SMIRNOV (LILLIEFORS)'],
      ['Statistik D', ksResult.statisticValue],
      ['p-value (Sig.)', ksResult.pValue],
      ['Keputusan Normality', ksResult.isNormal ? 'Normal (p > 0.05)' : 'Tidak Normal (p <= 0.05)'],
      [],
      ['NARRATIVE ACADEMIC CONCLUSION'],
      [academicNarrative]
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Uji Normalitas');
    XLSX.writeFile(wb, `Uji_Normalitas_${selectedVar}_DentaSync.xlsx`);
  };

  // Handler print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn" id="normality-test-view">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-teal-600/40 border border-teal-400/30 rounded-full text-xs font-bold text-teal-200 tracking-wider uppercase backdrop-blur-md">
              <Activity className="w-3.5 h-3.5 text-teal-300" />
              <span>Biostatistik Lanjutan • DentaSync Pro</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white font-display">
              Uji Normalitas Data
            </h2>
            <p className="text-teal-100/90 text-xs sm:text-sm font-medium leading-relaxed">
              Analisis sebaran Gaussian untuk menentukan kelayakan uji hipotesis <strong>Parametrik</strong> vs <strong>Non-Parametrik</strong> pada indikator kesehatan gigi &amp; mulut.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer"
              title="Unduh Hasil Laporan Excel"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-extrabold text-xs rounded-xl backdrop-blur-sm transition cursor-pointer"
              title="Cetak Ringkasan"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. Panel Konfigurasi Variabel & Saringan Data (Atas) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Konfigurasi Variabel &amp; Saringan Data
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Pilih indikator numerik, metode pengujian, dan saringan sampel responden
              </p>
            </div>
          </div>

          <span className="text-xs font-bold px-3 py-1 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 rounded-xl">
            Sample Active: <strong>N = {sampleSize}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Variabel Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Pilih Variabel Kontinu</span>
            </label>
            <select
              value={selectedVar}
              onChange={(e) => setSelectedVar(e.target.value as VariableOption)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="dmft">Indeks DMF-T (Gigi Tetap)</option>
              <option value="deft">Indeks def-t (Gigi Susu)</option>
              <option value="ohis">Skor OHI-S (Kebersihan Gigi)</option>
              <option value="karies">Jumlah Karies Total (D + d)</option>
              <option value="dicabut">Jumlah Gigi Dicabut (M + e)</option>
              <option value="karies_D">Gigi Berlubang Tetap (D)</option>
              <option value="karies_M">Gigi Hilang/Dicabut Tetap (M)</option>
              <option value="karies_F">Gigi Penambalan Tetap (F)</option>
              <option value="umur">Usia Responden (Tahun)</option>
            </select>
          </div>

          {/* Pemilihan Metode Uji */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Metode Uji Statistik</span>
            </label>
            <select
              value={methodMode}
              onChange={(e) => setMethodMode(e.target.value as TestMethodMode)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="auto">⚡ Otomatis (Rekomendasi Biostatistik)</option>
              <option value="shapiro">Shapiro-Wilk Test (N ≤ 50)</option>
              <option value="ks">Kolmogorov-Smirnov Test (N &gt; 50)</option>
              <option value="both">🔍 Bandingkan Kedua Metode</option>
            </select>
          </div>

          {/* Filter Kelompok Umur */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Filter Kelompok Umur</span>
            </label>
            <select
              value={filterAgeGroup}
              onChange={(e) => setFilterAgeGroup(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="semua">Semua Kelompok Umur</option>
              <option value="5-10">5 - 10 Tahun (Anak-anak)</option>
              <option value="10-18">10 - 18 Tahun (Remaja)</option>
              <option value="18-60">18 - 60 Tahun (Dewasa)</option>
              <option value="60+">60+ Tahun (Lansia)</option>
            </select>
          </div>

          {/* Filter Jenis Kelamin */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Filter Gender</span>
            </label>
            <select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            >
              <option value="semua">Semua Gender</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>
        </div>

        {/* Variable Description & Method Info */}
        <div className="p-4 bg-teal-50/50 dark:bg-slate-800/60 border border-teal-100 dark:border-slate-700/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold text-slate-800 dark:text-slate-200">
                {variableDetails.label}:
              </span>{' '}
              {variableDetails.desc}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Metode Terpakai:
            </span>
            <span className="px-2.5 py-1 bg-teal-600 text-white font-extrabold rounded-lg text-[10px] tracking-wide uppercase">
              {selectedMethod === 'shapiro_wilk' ? 'Shapiro-Wilk' : 'Kolmogorov-Smirnov'}
              {methodMode === 'auto' && ` (Auto: N ${sampleSize <= 50 ? '≤ 50' : '> 50'})`}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Kartu Summary / Hasil Keputusan Utama (Tengah) */}
      <div
        className={`rounded-3xl p-6 sm:p-8 border shadow-lg transition-all duration-300 relative overflow-hidden ${
          activeTestResult.isNormal
            ? 'bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-teal-600/10 dark:from-teal-950/50 dark:via-emerald-950/30 dark:to-teal-900/40 border-teal-300 dark:border-teal-800'
            : 'bg-gradient-to-br from-rose-500/10 via-amber-500/5 to-rose-600/10 dark:from-rose-950/50 dark:via-amber-950/30 dark:to-rose-900/40 border-rose-300 dark:border-rose-800'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 max-w-3xl">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md ${
                  activeTestResult.isNormal ? 'bg-teal-600' : 'bg-rose-600'
                }`}
              >
                {activeTestResult.isNormal ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : (
                  <AlertTriangle className="w-7 h-7" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                      activeTestResult.isNormal
                        ? 'bg-teal-100 text-teal-800 dark:bg-teal-900/80 dark:text-teal-200'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-900/80 dark:text-rose-200'
                    }`}
                  >
                    {activeTestResult.isNormal
                      ? '✓ BERDISTRIBUSI NORMAL'
                      : '⚠ TIDAK BERDISTRIBUSI NORMAL'}
                  </span>

                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    p-value = {activeTestResult.pValue.toFixed(4)} (α = {alpha})
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {activeTestResult.conclusion}
                </h3>
              </div>
            </div>

            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed bg-white/70 dark:bg-slate-900/70 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 backdrop-blur-xs">
              💡 <strong>Rekomendasi Analisis Inferensial:</strong> {activeTestResult.recommendation}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 min-w-[220px]">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Statistik Uji ({activeTestResult.statisticName})
              </span>
              <span className="text-2xl font-black text-teal-700 dark:text-teal-300">
                {activeTestResult.statisticValue.toFixed(4)}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Asymp. Sig. (2-tailed)
              </span>
              <span
                className={`text-2xl font-black ${
                  activeTestResult.isNormal
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {activeTestResult.pValue.toFixed(4)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Tabel Parameter Uji Statistik (Tengah-Bawah) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Rincian Parameter Statistik &amp; Hasil Uji
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Matriks perbandingan parameter deskriptif, kemencengan (skewness), dan nilai statistik uji
              </p>
            </div>
          </div>
        </div>

        {/* Statistical Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              Jumlah Sampel (N)
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
              {descStats.n}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              Rata-Rata (Mean)
            </span>
            <span className="text-lg font-black text-teal-700 dark:text-teal-300 mt-1 block">
              {descStats.mean}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              Std Deviasi (SD)
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
              ± {descStats.sd}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              Median (Q2)
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
              {descStats.median}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              IQR (Q3 - Q1)
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
              {descStats.iqr}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
              Rentang (Min - Max)
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white mt-1 block">
              {descStats.min} - {descStats.max}
            </span>
          </div>
        </div>

        {/* Detailed Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4">Metode Uji Statistik</th>
                <th className="py-3 px-4">Statistik Uji</th>
                <th className="py-3 px-4">Nilai Statistik</th>
                <th className="py-3 px-4">p-value (Sig.)</th>
                <th className="py-3 px-4">Keputusan Normalitas</th>
                <th className="py-3 px-4">Rekomendasi Uji Lanjutan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200 font-medium">
              {(methodMode === 'both' || methodMode === 'shapiro' || (methodMode === 'auto' && selectedMethod === 'shapiro_wilk')) && (
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4 font-bold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-teal-500" />
                    Shapiro-Wilk Test
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-600 dark:text-slate-400">
                    W
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-teal-700 dark:text-teal-300">
                    {shapiroResult.statisticValue.toFixed(4)}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs ${
                        shapiroResult.isNormal
                          ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      {shapiroResult.pValue.toFixed(4)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-bold">
                    {shapiroResult.isNormal ? (
                      <span className="text-teal-600 dark:text-teal-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Berdistribusi Normal
                      </span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Tidak Normal
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 text-[11px]">
                    {shapiroResult.isNormal ? 'Uji Parametrik (t-test, ANOVA)' : 'Uji Non-Parametrik (Mann-Whitney, Wilcoxon)'}
                  </td>
                </tr>
              )}

              {(methodMode === 'both' || methodMode === 'ks' || (methodMode === 'auto' && selectedMethod === 'kolmogorov_smirnov')) && (
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4 font-bold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Kolmogorov-Smirnov (Lilliefors)
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-600 dark:text-slate-400">
                    D
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-teal-700 dark:text-teal-300">
                    {ksResult.statisticValue.toFixed(4)}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs ${
                        ksResult.isNormal
                          ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}
                    >
                      {ksResult.pValue.toFixed(4)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-bold">
                    {ksResult.isNormal ? (
                      <span className="text-teal-600 dark:text-teal-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Berdistribusi Normal
                      </span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Tidak Normal
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 text-[11px]">
                    {ksResult.isNormal ? 'Uji Parametrik (t-test, ANOVA)' : 'Uji Non-Parametrik (Mann-Whitney, Wilcoxon)'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Skewness & Kurtosis Indicator */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Kemencengan (Skewness)
              </span>
              <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300">
                {descStats.skewness} (SE: ±{descStats.skewnessStdErr})
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {descStats.skewness > 0.5
                ? 'Menceng ke kanan (positive skew): Banyak data bernilai rendah.'
                : descStats.skewness < -0.5
                ? 'Menceng ke kiri (negative skew): Banyak data bernilai tinggi.'
                : 'Simetris sempurna (sebaran mendekati lonceng ideal).'}
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Keruncingan (Kurtosis)
              </span>
              <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-300">
                {descStats.kurtosis} (SE: ±{descStats.kurtosisStdErr})
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {descStats.kurtosis > 1
                ? 'Leptokurtik: Puncak grafik relatif runcing dan memusat.'
                : descStats.kurtosis < -1
                ? 'Platikurtik: Puncak grafik landai/mendatar.'
                : 'Mesokurtik: Keruncingan grafik normal (ideal Gaussian).'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Visualisasi Grafik Distribusi (Bawah) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Visualisasi Grafik Distribusi Data
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Histogram frekuensi dengan Kurva Bell &amp; Normal Q-Q Scatter Plot
              </p>
            </div>
          </div>

          {/* Chart Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl shrink-0">
            <button
              onClick={() => setActiveChartTab('histogram')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeChartTab === 'histogram'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Histogram &amp; Kurva Bell</span>
            </button>
            <button
              onClick={() => setActiveChartTab('qqplot')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeChartTab === 'qqplot'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Normal Q-Q Plot</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Histogram & Kurva Bell */}
        {activeChartTab === 'histogram' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
              <span>Sumbu X: Kelas Interval {variableDetails.label}</span>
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
                      name === 'actualCount' ? 'Frekuensi Teramati' : 'Frekuensi Ekspektasi Normal'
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
        {activeChartTab === 'qqplot' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 px-2">
              <span>Sumbu X: Kuantil Teoritis Normal (Z-score)</span>
              <span>Sumbu Y: Nilai Teramati ({variableDetails.unit})</span>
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
                        ? `Nilai ${variableDetails.label}`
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
                <strong>Interpretasi Normal Q-Q Plot:</strong> Apabila titik-titik responden tersebar berimpit secara linier membentuk garis lurus diagonal, maka data mengikuti distribusi Normal. Apabila titik-titik melengkung jauh membentuk huruf S atau U, maka data mengalami deviasi (tidak normal).
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. Kartu Rekomendasi Uji Lanjutan & Sintesis Naratif (Paling Bawah) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Decision Tree for Next Statistical Test */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="w-9 h-9 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
              <GitCompare className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Panduan Pemilihan Uji Hipotesis Lanjutan
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Peta jalan keputusan biostatistik sesuai kondisi normalitas variabel saat ini
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 block">
                  Komparasi 2 Kelompok Berpasangan
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  misal: Pre vs Post OHI-S sebelum &amp; sesudah sikat gigi
                </span>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl font-bold text-xs ${
                  activeTestResult.isNormal
                    ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300'
                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {activeTestResult.isNormal ? 'Paired t-Test' : 'Wilcoxon Signed-Rank'}
              </span>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 block">
                  Komparasi 2 Kelompok Bebas
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  misal: Bedakan skor DMF-T Pria vs Wanita
                </span>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl font-bold text-xs ${
                  activeTestResult.isNormal
                    ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300'
                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {activeTestResult.isNormal ? 'Independent t-Test' : 'Mann-Whitney U Test'}
              </span>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 block">
                  Komparasi &gt; 2 Kelompok (Multivariabel)
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  misal: DMF-T antar 4 kelompok umur (5-10, 10-18, 18-60, 60+)
                </span>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl font-bold text-xs ${
                  activeTestResult.isNormal
                    ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300'
                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {activeTestResult.isNormal ? 'One-Way ANOVA' : 'Kruskal-Wallis Test'}
              </span>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <span className="font-extrabold text-slate-800 dark:text-slate-200 block">
                  Hubungan / Korelasi Antar Variabel
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  misal: Hubungan antara Umur dengan Jumlah Karies
                </span>
              </div>
              <span
                className={`px-3 py-1.5 rounded-xl font-bold text-xs ${
                  activeTestResult.isNormal
                    ? 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-300'
                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {activeTestResult.isNormal ? 'Pearson Correlation' : 'Spearman Correlation'}
              </span>
            </div>
          </div>
        </div>

        {/* Right Card: Copyable Narrative Paragraph for Academic Papers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold">
                  <BookOpen className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Sintesis Narasi Laporan Penelitian
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Format paragraf ilmiah siap salin untuk karya tulis/skripsi/jurnal
                  </p>
                </div>
              </div>

              <button
                onClick={handleCopyNarrative}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs rounded-xl transition cursor-pointer shadow-xs"
              >
                {copiedNarrative ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNarrative ? 'Tersalin!' : 'Salin Teks'}</span>
              </button>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-sans italic">
              "{academicNarrative}"
            </div>
          </div>

          <div className="pt-2 text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-between">
            <span>DentaSync Pro Normality Module v2.5</span>
            <span>Standar Biostatistik WHO &amp; Kemenkes RI</span>
          </div>
        </div>
      </div>
    </div>
  );
}
