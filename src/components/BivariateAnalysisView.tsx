import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { 
  GitCompare, 
  CheckCircle2, 
  AlertTriangle, 
  FileSpreadsheet, 
  Printer, 
  Filter, 
  PieChart as PieChartIcon, 
  Info,
  BarChart2,
  Layers,
  MessageSquareQuote,
  ClipboardList,
  TrendingUp,
  Sparkles,
  HelpCircle,
  Plus,
  BookOpen,
  UserCheck,
  Check
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import * as XLSX from 'xlsx';

interface BivariateAnalysisViewProps {
  respondents: RespondentData[];
  currentUser?: UserProfile | null;
  currentSessionName?: string;
}

type VarXType = 'kelompokUmur' | 'gender' | 'petugas';
type VarYType = 'statusRujukan' | 'kategoriDmft' | 'kondisiMukosa';
type ChartDisplayMode = 'grouped' | 'stacked' | 'percent';

// --- Lanczos Log Gamma and Chi-Square Distribution Functions ---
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
  if (x < 0) return 0;
  if (x === 0) return 0;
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
  const pval = 1 - p;
  return Math.max(0, Math.min(1, pval));
}

// Subjective Questionnaire Response Interface
interface QualitativeSurveyItem {
  id: string;
  question: string;
  category: string;
  options: { label: string; countPercent: number; note: string }[];
  quotes: string[];
}

export default function BivariateAnalysisView({ 
  respondents, 
  currentSessionName = 'Stan Pemeriksaan Gigi'
}: BivariateAnalysisViewProps) {
  // Selections
  const [varX, setVarX] = useState<VarXType>('kelompokUmur');
  const [varY, setVarY] = useState<VarYType>('statusRujukan');
  const [chartMode, setChartMode] = useState<ChartDisplayMode>('grouped');
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [ageFilter, setAgeFilter] = useState<string>('all');

  // Interactive Questionnaire Modal / Form State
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

  // Labels Mapping
  const varXLabels: Record<VarXType, string> = {
    kelompokUmur: 'Kelompok Umur',
    gender: 'Jenis Kelamin (Gender)',
    petugas: 'Petugas / Surveyor'
  };

  const varYLabels: Record<VarYType, string> = {
    statusRujukan: 'Status Rujukan Pasien',
    kategoriDmft: 'Kategori Keparahan DMF-T',
    kondisiMukosa: 'Kondisi Mukosa Oral'
  };

  // Color Palette for Y Categories
  const categoryColors = [
    '#e11d48', // rose-600
    '#0284c7', // sky-600
    '#059669', // emerald-600
    '#d97706', // amber-600
    '#7c3aed', // violet-600
    '#db2777'  // pink-600
  ];

  // 1. Filtered Data
  const filteredRespondents = useMemo(() => {
    return respondents.filter(r => {
      if (genderFilter !== 'all' && r.jenisKelamin !== genderFilter) return false;
      if (ageFilter !== 'all' && r.kelompokUmur !== ageFilter) return false;
      return true;
    });
  }, [respondents, genderFilter, ageFilter]);

  // Helper getters for X and Y values
  const getXCategory = (r: RespondentData, vX: VarXType): string => {
    if (vX === 'kelompokUmur') {
      return r.kelompokUmur || 'Lainnya';
    }
    if (vX === 'gender') {
      return r.jenisKelamin || 'Tidak Teridentifikasi';
    }
    if (vX === 'petugas') {
      const examiner = r.consent?.examinerName || r.createdBy || 'Petugas Umum';
      return examiner.replace(/^drg\.\s*/i, 'drg. ');
    }
    return 'Lainnya';
  };

  const getYCategory = (r: RespondentData, vY: VarYType): string => {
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

  // 2. Perform Cross-Tabulation & Chi-Square Calculation
  const bivariateResult = useMemo(() => {
    if (filteredRespondents.length === 0) {
      return {
        xCategories: [],
        yCategories: [],
        matrix: {} as Record<string, Record<string, number>>,
        rowTotals: {} as Record<string, number>,
        colTotals: {} as Record<string, number>,
        grandTotal: 0,
        chi2: 0,
        df: 0,
        pValue: 1,
        cramersV: 0,
        effectSizeText: 'Sangat Lemah',
        expectedMatrix: {} as Record<string, Record<string, number>>,
        cellsWithExpectedLessThan5: 0,
        totalCells: 0,
        chartData: [],
        highestGroupX: '',
        highestGroupY: '',
        highestPercentage: 0
      };
    }

    const xSet = new Set<string>();
    const ySet = new Set<string>();

    filteredRespondents.forEach(r => {
      xSet.add(getXCategory(r, varX));
      ySet.add(getYCategory(r, varY));
    });

    const xCategories = Array.from(xSet).sort((a, b) => {
      const order = ['5-10', '10-18', '18-60', '60+', 'Laki-laki', 'Perempuan'];
      const idxA = order.indexOf(a);
      const idxB = order.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a.localeCompare(b);
    });

    const yCategories = Array.from(ySet).sort((a, b) => {
      const order = ['Rawat Mandiri / Tidak Rujuk', 'Perlu Rujukan', 'Rendah (0 - 2)', 'Sedang (3 - 4)', 'Tinggi (≥ 5)', 'Normal / Sehat', 'Berkelainan (Berdarah/Lesi)'];
      const idxA = order.indexOf(a);
      const idxB = order.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a.localeCompare(b);
    });

    const matrix: Record<string, Record<string, number>> = {};
    const rowTotals: Record<string, number> = {};
    const colTotals: Record<string, number> = {};

    xCategories.forEach(x => {
      matrix[x] = {};
      rowTotals[x] = 0;
      yCategories.forEach(y => {
        matrix[x][y] = 0;
        if (!colTotals[y]) colTotals[y] = 0;
      });
    });

    filteredRespondents.forEach(r => {
      const xVal = getXCategory(r, varX);
      const yVal = getYCategory(r, varY);
      if (matrix[xVal] && matrix[xVal][yVal] !== undefined) {
        matrix[xVal][yVal] += 1;
        rowTotals[xVal] += 1;
        colTotals[yVal] += 1;
      }
    });

    const grandTotal = filteredRespondents.length;

    let chi2 = 0;
    const expectedMatrix: Record<string, Record<string, number>> = {};
    let cellsWithExpectedLessThan5 = 0;
    let totalCells = 0;

    let highestGroupX = '';
    let highestGroupY = '';
    let highestPctVal = -1;

    xCategories.forEach(x => {
      expectedMatrix[x] = {};
      const rTot = rowTotals[x];
      yCategories.forEach(y => {
        totalCells += 1;
        const expected = (rTot * colTotals[y]) / (grandTotal || 1);
        expectedMatrix[x][y] = Number(expected.toFixed(2));

        if (expected < 5) {
          cellsWithExpectedLessThan5 += 1;
        }

        const observed = matrix[x][y];
        if (expected > 0) {
          const diff = observed - expected;
          chi2 += (diff * diff) / expected;
        }

        const pct = rTot > 0 ? (observed / rTot) * 100 : 0;
        if (pct > highestPctVal) {
          highestPctVal = pct;
          highestGroupX = x;
          highestGroupY = y;
        }
      });
    });

    const activeRowsCount = xCategories.filter(x => rowTotals[x] > 0).length;
    const activeColsCount = yCategories.filter(y => colTotals[y] > 0).length;
    const df = Math.max(1, (activeRowsCount - 1) * (activeColsCount - 1));

    const pValue = chiSquarePValue(chi2, df);

    // Cramér's V calculation
    const minDim = Math.min(activeRowsCount - 1, activeColsCount - 1) || 1;
    const cramersV = Math.sqrt(chi2 / (grandTotal * minDim));

    let effectSizeText = 'Sangat Lemah';
    if (cramersV >= 0.5) effectSizeText = 'Sangat Kuat';
    else if (cramersV >= 0.3) effectSizeText = 'Sedang - Kuat';
    else if (cramersV >= 0.1) effectSizeText = 'Lemah';

    const chartData = xCategories.map(x => {
      const item: Record<string, any> = { categoryX: x };
      const rowSum = rowTotals[x] || 1;
      yCategories.forEach(y => {
        const count = matrix[x][y];
        item[y] = count;
        item[`${y}_percent`] = Number(((count / rowSum) * 100).toFixed(1));
      });
      return item;
    });

    return {
      xCategories,
      yCategories,
      matrix,
      rowTotals,
      colTotals,
      grandTotal,
      chi2: Number(chi2.toFixed(3)),
      df,
      pValue: Number(pValue.toFixed(4)),
      cramersV: Number(cramersV.toFixed(3)),
      effectSizeText,
      expectedMatrix,
      cellsWithExpectedLessThan5,
      totalCells,
      chartData,
      highestGroupX,
      highestGroupY,
      highestPercentage: Number(highestPctVal.toFixed(1))
    };
  }, [filteredRespondents, varX, varY]);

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
    if (bivariateResult.grandTotal === 0) return;

    const dataRows: any[] = [];
    
    dataRows.push(['HASIL ANALISIS BIVARIAT & TABULASI SILANG (CROSS-TABULATION)']);
    dataRows.push([`Sesi Pemeriksaan: ${currentSessionName}`]);
    dataRows.push([`Variabel Independen (X): ${varXLabels[varX]}`]);
    dataRows.push([`Variabel Dependen (Y): ${varYLabels[varY]}`]);
    dataRows.push([`Total Sampel Pasien: ${bivariateResult.grandTotal}`]);
    dataRows.push([]);

    const tableHeader = [varXLabels[varX], ...bivariateResult.yCategories.map(y => `${y} (n & %)`), 'Total Responden'];
    dataRows.push(tableHeader);

    bivariateResult.xCategories.forEach(x => {
      const rowTotal = bivariateResult.rowTotals[x];
      const row: any[] = [x];
      bivariateResult.yCategories.forEach(y => {
        const cnt = bivariateResult.matrix[x][y];
        const pct = rowTotal > 0 ? ((cnt / rowTotal) * 100).toFixed(1) : '0';
        row.push(`${cnt} (${pct}%)`);
      });
      row.push(rowTotal);
      dataRows.push(row);
    });

    const totalRow: any[] = ['Total Sesi'];
    bivariateResult.yCategories.forEach(y => {
      const colTot = bivariateResult.colTotals[y];
      const pct = ((colTot / bivariateResult.grandTotal) * 100).toFixed(1);
      totalRow.push(`${colTot} (${pct}%)`);
    });
    totalRow.push(bivariateResult.grandTotal);
    dataRows.push(totalRow);

    dataRows.push([]);
    dataRows.push(['UJI STATISTIK CHI-SQUARE (χ²)']);
    dataRows.push(['Nilai Chi-Square (χ²)', bivariateResult.chi2]);
    dataRows.push(['Derajat Kebebasan (df)', bivariateResult.df]);
    dataRows.push(['p-value', bivariateResult.pValue < 0.001 ? '< 0.001' : bivariateResult.pValue]);
    dataRows.push(['Cramér\'s V (Ukuran Efek)', bivariateResult.cramersV]);
    dataRows.push(['Kesimpulan', bivariateResult.pValue < 0.05 ? 'Signifikan (Terdapat Hubungan)' : 'Tidak Signifikan']);

    const ws = XLSX.utils.aoa_to_sheet(dataRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Analisis Bivariat');
    XLSX.writeFile(wb, `Analisis_Bivariat_${varX}_vs_${varY}.xlsx`);
  };

  const isSignificant = bivariateResult.pValue < 0.05;

  return (
    <div className="space-y-8 animate-fadeIn" id="bivariate-analysis-view">
      
      {/* View Header Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-rose-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-rose-900/30 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/20 border border-rose-500/30 rounded-full text-rose-300 text-[11px] font-bold tracking-wider uppercase">
              <GitCompare className="w-3.5 h-3.5" />
              <span>Modul Mixed-Methods: Analisis Kuantitatif &amp; Kualitatif</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white">
              Modul Analisis Bivariat (Cross-Tabulation &amp; Chi-Square)
            </h2>
            <p className="text-slate-300 text-xs leading-relaxed font-medium">
              Integrasi analisis kuantitatif uji beda proporsi dengan narasi kualitatif dari persepsi kuesioner dan anamnesis pasien untuk simpulan klinis yang komprehensif.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              onClick={handleExportExcel}
              disabled={bivariateResult.grandTotal === 0}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Hasil (Excel)</span>
            </button>
            <button
              onClick={() => window.print()}
              disabled={bivariateResult.grandTotal === 0}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-slate-200 border border-white/20 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Panel: Variable Selector & Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
            <Filter className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>Konfigurasi Variabel &amp; Saringan Data</span>
          </h3>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            Teranalisis: <strong className="text-rose-600 dark:text-rose-400 font-extrabold">{bivariateResult.grandTotal}</strong> Pasien
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Variable X Selector - Highlighted */}
          <div className="space-y-2 p-3.5 bg-rose-50/60 dark:bg-rose-950/20 border-2 border-rose-300 dark:border-rose-800/80 rounded-2xl transition shadow-xs">
            <label className="text-[11px] font-black uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center justify-between">
              <span>Variabel Independen (X)</span>
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            </label>
            <select
              value={varX}
              onChange={(e) => setVarX(e.target.value as VarXType)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 rounded-xl text-xs font-extrabold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 transition cursor-pointer"
            >
              <option value="kelompokUmur">Kelompok Umur Pasien</option>
              <option value="gender">Jenis Kelamin / Gender</option>
              <option value="petugas">Petugas / Surveyor Pemeriksa</option>
            </select>
          </div>

          {/* Variable Y Selector - Highlighted */}
          <div className="space-y-2 p-3.5 bg-rose-50/60 dark:bg-rose-950/20 border-2 border-rose-300 dark:border-rose-800/80 rounded-2xl transition shadow-xs">
            <label className="text-[11px] font-black uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center justify-between">
              <span>Variabel Dependen / Hasil (Y)</span>
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            </label>
            <select
              value={varY}
              onChange={(e) => setVarY(e.target.value as VarYType)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 rounded-xl text-xs font-extrabold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500 transition cursor-pointer"
            >
              <option value="statusRujukan">Status Rujukan (Rujuk vs Mandiri)</option>
              <option value="kategoriDmft">Kategori Keparahan DMF-T</option>
              <option value="kondisiMukosa">Kondisi Mukosa Oral (Normal vs Berkelainan)</option>
            </select>
          </div>

          {/* Filter Gender */}
          <div className="space-y-2 p-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Saring Jenis Kelamin
            </label>
            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 transition cursor-pointer"
            >
              <option value="all">Semua Jenis Kelamin</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>

          {/* Filter Kelompok Umur */}
          <div className="space-y-2 p-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              Saring Kelompok Umur
            </label>
            <select
              value={ageFilter}
              onChange={(e) => setAgeFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 transition cursor-pointer"
            >
              <option value="all">Semua Kelompok Umur</option>
              <option value="5-10">5 - 10 Tahun</option>
              <option value="10-18">10 - 18 Tahun</option>
              <option value="18-60">18 - 60 Tahun</option>
              <option value="60+">&gt; 60 Tahun</option>
            </select>
          </div>

        </div>
      </div>

      {/* Prominent Sub-Header: "Membandingkan: [Variabel X] VS [Variabel Y]" */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:px-6 shadow-xs border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-black shrink-0">
            <GitCompare className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest text-slate-400 block">Fokus Komparasi Bivariat</span>
            <h3 className="text-xs sm:text-sm font-black text-white">
              Membandingkan: <span className="text-rose-400 font-black">{varXLabels[varX]}</span> <span className="text-slate-400 font-semibold px-1">VS</span> <span className="text-rose-400 font-black">{varYLabels[varY]}</span>
            </h3>
          </div>
        </div>
        <span className="text-xs font-bold text-slate-300 bg-slate-800 px-3 py-1 rounded-full border border-slate-700 shrink-0">
          Total Teranalisis: <strong className="text-rose-400 font-extrabold">{bivariateResult.grandTotal}</strong> Responden
        </span>
      </div>

      {bivariateResult.grandTotal === 0 ? (
        <div className="p-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-center space-y-3">
          <Info className="w-10 h-10 text-slate-400 mx-auto" />
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">Tidak ada data pasien yang memenuhi kriteria saringan.</h4>
          <p className="text-xs text-slate-500">Coba ubah saringan jenis kelamin atau kelompok umur untuk melihat analisis bivariat.</p>
        </div>
      ) : (
        <>
          {/* 1. STATISTICAL HYPOTHESIS CONCLUSION CARD (REDESIGNED FOR ULTRA-RESPONSIVE DISPLAY) */}
          <div className={`p-6 sm:p-8 rounded-3xl border shadow-xs transition-all w-full overflow-hidden ${
            isSignificant 
              ? 'bg-gradient-to-br from-emerald-50/90 to-emerald-100/40 dark:from-emerald-950/40 dark:to-slate-900 border-emerald-200 dark:border-emerald-900/50 text-emerald-950 dark:text-emerald-100'
              : 'bg-gradient-to-br from-amber-50/90 to-amber-100/40 dark:from-amber-950/40 dark:to-slate-900 border-amber-200 dark:border-amber-900/50 text-amber-950 dark:text-amber-100'
          }`}>
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 w-full">
              
              {/* Left Content Area */}
              <div className="space-y-4 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {isSignificant ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                  <h4 className="text-xs sm:text-sm font-black tracking-wider uppercase font-display">
                    HASIL UJI HIPOTESIS CHI-SQUARE (χ²)
                  </h4>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    isSignificant 
                      ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-950 dark:text-emerald-100' 
                      : 'bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-100'
                  }`}>
                    {isSignificant ? 'ADA HUBUNGAN SIGNIFIKAN (P < 0.05)' : 'TIDAK ADA HUBUNGAN SIGNIFIKAN (P ≥ 0.05)'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed font-semibold text-slate-800 dark:text-slate-200 break-words">
                  {isSignificant ? (
                    <>
                      Terdapat hubungan yang <strong>signifikan secara statistik</strong> antara variabel <strong>{varXLabels[varX]}</strong> dengan <strong>{varYLabels[varY]}</strong> pada derajat kepercayaan 95% (α = 0.05). Hipotesis Nol (H₀) ditolak.
                    </>
                  ) : (
                    <>
                      <strong>Tidak terdapat hubungan yang signifikan</strong> secara statistik antara variabel <strong>{varXLabels[varX]}</strong> dengan <strong>{varYLabels[varY]}</strong> pada derajat kepercayaan 95% (α = 0.05). Hipotesis Nol (H₀) diterima.
                    </>
                  )}
                </p>

                {bivariateResult.cellsWithExpectedLessThan5 > 0 && (
                  <div className="p-3 rounded-xl bg-amber-100/60 dark:bg-amber-900/30 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2 border border-amber-200/60 dark:border-amber-800/40">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>Catatan Validitas: Terdapat {bivariateResult.cellsWithExpectedLessThan5} dari {bivariateResult.totalCells} sel ({((bivariateResult.cellsWithExpectedLessThan5 / bivariateResult.totalCells) * 100).toFixed(0)}%) dengan nilai ekspektasi &lt; 5.</span>
                  </div>
                )}
              </div>

              {/* Right Statistics Badges Grid (Fixed Width & Spacing) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full lg:w-auto shrink-0 bg-white/90 dark:bg-slate-900/90 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center shadow-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">NILAI CHI-SQUARE (χ²)</span>
                  <span className="text-xl font-black text-slate-800 dark:text-slate-100 block">{bivariateResult.chi2}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">DERAJAT KEBEBASAN (DF)</span>
                  <span className="text-xl font-black text-slate-800 dark:text-slate-100 block">{bivariateResult.df}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">P-VALUE</span>
                  <span className={`text-xl font-black block ${isSignificant ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'}`}>
                    {bivariateResult.pValue < 0.001 ? '< 0.001' : bivariateResult.pValue}
                  </span>
                </div>
              </div>

            </div>
          </div>

          {/* URUTAN 2: TABEL KONTINGENSI (CROSS-TABULATION) DENGAN VISUAL HIGHLIGHT PERSENTASE TERTINGGI */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Tabel Kontingensi Tabulasi Silang (Cross-Tabulation)</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Distribusi frekuensi (n) dan persentase (%) berdasarkan total baris. Sel dengan persentase tertinggi tiap baris disorot dengan warna aksen.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-xl text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                <span>Highlight Soft Pink Badge = Persentase Tertinggi Baris</span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                    <th className="p-4 border-r border-slate-200 dark:border-slate-700 bg-slate-200/60 dark:bg-slate-700/60 min-w-[180px]">
                      {varXLabels[varX]} \ {varYLabels[varY]}
                    </th>
                    {bivariateResult.yCategories.map((y) => (
                      <th key={y} className="p-4 text-center border-r border-slate-200 dark:border-slate-700 min-w-[150px]">
                        <span className="block font-bold truncate text-slate-800 dark:text-slate-100">{y}</span>
                        <span className="text-[9px] font-semibold text-slate-400 lowercase block mt-0.5">Frekuensi (n) &amp; (%)</span>
                      </th>
                    ))}
                    <th className="p-4 text-center bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-extrabold min-w-[140px]">
                      Total Baris
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {bivariateResult.xCategories.map((x) => {
                    const rowTotal = bivariateResult.rowTotals[x] || 0;
                    const maxRowValue = Math.max(...bivariateResult.yCategories.map(y => bivariateResult.matrix[x][y] || 0));

                    return (
                      <tr key={x} className="hover:bg-rose-50/30 dark:hover:bg-slate-800/60 transition">
                        <td className="p-4 font-extrabold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-850">
                          {x}
                        </td>
                        {bivariateResult.yCategories.map((y) => {
                          const count = bivariateResult.matrix[x][y] || 0;
                          const pct = rowTotal > 0 ? ((count / rowTotal) * 100).toFixed(1) : '0';
                          const isHighestCell = maxRowValue > 0 && count === maxRowValue;

                          return (
                            <td 
                              key={y} 
                              className={`p-4 text-center border-r border-slate-200/70 dark:border-slate-800 transition-colors ${
                                isHighestCell 
                                  ? 'bg-rose-50/90 dark:bg-rose-950/50' 
                                  : ''
                              }`}
                            >
                              <span className={`block text-base ${isHighestCell ? 'font-black text-rose-700 dark:text-rose-300' : 'font-bold text-slate-800 dark:text-slate-100'}`}>
                                {count}
                              </span>
                              <span 
                                className={`inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold transition ${
                                  isHighestCell 
                                    ? 'bg-rose-600 text-white shadow-xs ring-2 ring-rose-300 dark:ring-rose-800' 
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {pct}%
                                {isHighestCell && <span className="text-[9px]">★ Dominan</span>}
                              </span>
                            </td>
                          );
                        })}
                        <td className="p-4 text-center bg-rose-50/40 dark:bg-rose-950/20 font-extrabold text-slate-800 dark:text-slate-100">
                          <span className="block text-base font-black">{rowTotal}</span>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100/70 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
                            {((rowTotal / bivariateResult.grandTotal) * 100).toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 dark:bg-slate-800 font-extrabold text-slate-800 dark:text-slate-100 border-t-2 border-slate-300 dark:border-slate-700 text-xs">
                    <td className="p-4 border-r border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[11px]">
                      Total Responden
                    </td>
                    {bivariateResult.yCategories.map((y) => {
                      const colTot = bivariateResult.colTotals[y] || 0;
                      const colPct = ((colTot / bivariateResult.grandTotal) * 100).toFixed(1);
                      return (
                        <td key={y} className="p-4 text-center border-r border-slate-200 dark:border-slate-700">
                          <span className="block text-base font-black">{colTot}</span>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            {colPct}%
                          </span>
                        </td>
                      );
                    })}
                    <td className="p-4 text-center bg-rose-100 dark:bg-rose-900/50 text-rose-900 dark:text-rose-100 font-black">
                      <span className="block text-base font-black">{bivariateResult.grandTotal}</span>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                        100%
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* URUTAN 3: VISUALISASI GRAFIK DISTRIBUSI */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Visualisasi Grafik Distribusi Perbandingan</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Perbandingan visual sebaran kategori variabel Y terhadap variabel X.
                </p>
              </div>

              {/* Chart Mode Controls */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                <button
                  onClick={() => setChartMode('grouped')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    chartMode === 'grouped'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>Berdampingan</span>
                </button>
                <button
                  onClick={() => setChartMode('stacked')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    chartMode === 'stacked'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Bertumpuk (Count)</span>
                </button>
                <button
                  onClick={() => setChartMode('percent')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    chartMode === 'percent'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <PieChartIcon className="w-3.5 h-3.5" />
                  <span>100% Persentase</span>
                </button>
              </div>
            </div>

            {/* Recharts Container */}
            <div className="h-96 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={bivariateResult.chartData}
                  margin={{ top: 20, right: 30, left: 15, bottom: 25 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                  <XAxis 
                    dataKey="categoryX" 
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickMargin={12}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }}
                    unit={chartMode === 'percent' ? '%' : ''}
                    domain={chartMode === 'percent' ? [0, 100] : [0, 'auto']}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickMargin={8}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      borderRadius: '16px', 
                      border: 'none', 
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      padding: '12px 16px',
                      boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)'
                    }}
                    formatter={(value: any, name: any) => [
                      chartMode === 'percent' ? `${value}%` : `${value} Pasien`,
                      name
                    ]}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '24px', fontSize: '12px', fontWeight: 'bold' }} 
                  />
                  {bivariateResult.yCategories.map((yCat, index) => {
                    const color = categoryColors[index % categoryColors.length];
                    const dataKey = chartMode === 'percent' ? `${yCat}_percent` : yCat;
                    const isStack = chartMode !== 'grouped';

                    return (
                      <Bar 
                        key={yCat} 
                        dataKey={dataKey} 
                        name={yCat} 
                        fill={color} 
                        stackId={isStack ? 'a' : undefined} 
                        radius={chartMode === 'grouped' ? [6, 6, 0, 0] : [0, 0, 0, 0]} 
                      />
                    );
                  })}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* URUTAN 4: CARD DESKRIPSI ANALISIS KUANTITATIF & KUALITATIF (SIMPULAN / SINTESIS AKHIR) */}
          <div className="space-y-8 border-t-2 border-dashed border-slate-200 dark:border-slate-800 pt-8">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-slate-900 dark:bg-rose-950 text-white dark:text-rose-200 font-extrabold text-[11px] uppercase tracking-wider rounded-full">
                Simpulan &amp; Sintesis Akhir
              </span>
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 font-display">
                Interpretasi Hasil Analisis Kuantitatif &amp; Kualitatif Bivariat
              </h3>
            </div>

            {/* 4A. CARD DESKRIPSI ANALISIS KUANTITATIF BIVARIAT */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>Deskripsi Analisis Kuantitatif Bivariat</span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Interpretasi matematis, proporsi terbesar, dan kesimpulan signifikansi hubungan antar variabel.
                  </p>
                </div>
              </div>

              {/* Quantitative Narrative Paragraph */}
              <div className="p-5 rounded-2xl bg-rose-50/30 dark:bg-slate-800/40 border border-rose-100/80 dark:border-slate-700/80 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-3 font-medium">
                <p>
                  <strong>1. Distribusi Frekuensi &amp; Proporsi Dominan:</strong> Dari total sampel sebesar <strong>N = {bivariateResult.grandTotal}</strong> responden, proporsi tertinggi ditemukan pada kelompok <strong>{bivariateResult.highestGroupX}</strong> dengan kategori <strong>{bivariateResult.highestGroupY}</strong> yaitu sebesar <strong>{bivariateResult.highestPercentage}%</strong> dari total responden pada kelompok tersebut.
                </p>
                <p>
                  <strong>2. Pengujian Uji Beda Proporsi (Chi-Square Test):</strong> Nilai statistik Chi-Square dihitung sebesar <strong>χ² = {bivariateResult.chi2}</strong> dengan derajat kebebasan <strong>df = {bivariateResult.df}</strong>. Hasil ini menghasilkan nilai probabilitas <strong>p-value = {bivariateResult.pValue < 0.001 ? '< 0.001' : bivariateResult.pValue}</strong>.
                </p>
                <p>
                  <strong>3. Implikasi Kuantitatif Klinis:</strong> {isSignificant ? (
                    `Berdasarkan α = 0.05 (p < 0.05), secara statistik terdapat perbedaan proporsi ${varYLabels[varY]} yang signifikan antar sub-kelompok ${varXLabels[varX]}. Hal ini mengindikasikan adanya kecenderungan pola klinis antar kelompok sampel.`
                  ) : (
                    `Nilai p-value (p ≥ 0.05) mengindikasikan bahwa secara kuantitatif variasi ${varYLabels[varY]} terdistribusi relatif merata di seluruh kelompok ${varXLabels[varX]}, tanpa ada bias kelompok yang dominan secara signifikan.`
                  )}
                </p>
              </div>
            </div>

            {/* 4B. CARD DESKRIPSI ANALISIS KUALITATIF & KUESIONER PERSEPSI SUBJEKTIF RESPONDEN */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                    <MessageSquareQuote className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span>Deskripsi Analisis Kualitatif &amp; Kuesioner Persepsi Subjektif Responden</span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Rangkuman pendapat kualitatif, keluhan utama anamnesis, dan kendala subjektif responden.
                  </p>
                </div>

                {/* Modal trigger button for new qualitative questionnaire entry */}
                <button
                  type="button"
                  onClick={() => setShowQuestionnaireModal(true)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-extrabold text-xs shadow-xs transition flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Input Pendapat Kuesioner Baru</span>
                </button>
              </div>

              {/* Qualitative Narrative Synthesis Box */}
              <div className="p-5 rounded-2xl bg-amber-50/40 dark:bg-slate-800/40 border border-amber-200/60 dark:border-slate-700/80 text-xs leading-relaxed text-slate-700 dark:text-slate-300 space-y-3 font-medium">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-extrabold text-xs">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Sintesis Tema Kualitatif dari Hasil Anamnesis &amp; Kuesioner:</span>
                </div>
                <ul className="space-y-2 list-disc list-inside text-slate-700 dark:text-slate-300">
                  <li>
                    <strong>Tema 1 (Rasa Sakit &amp; Ngilu)</strong>: Sebagian besar responden dengan status <em>Perlu Rujukan</em> atau <em>DMF-T Tinggi</em> menyatakan baru menyadari keparahan masalah gigi setelah timbul rasa sakit saat malam hari atau ngilu kronis saat mengunyah.
                  </li>
                  <li>
                    <strong>Tema 2 (Hambatan Psikologis &amp; Kecemasan)</strong>: Faktor utama penundaan kunjungan ke dokter gigi adalah rasa cemas terhadap alat medis (mesin bor/tang pencabutan) serta anggapan subjektif bahwa sakit gigi "akan sembuh sendiri" dengan obat warung.
                  </li>
                  <li>
                    <strong>Tema 3 (Persepsi Kebiasaan Gosok Gigi)</strong>: Sebagian responden mengaku sudah menyikat gigi rutin, namun secara kualitatif waktu menyikat gigi hanya dilakukan saat mandi pagi/sore dan tidak pernah dilakukan sebelum tidur malam.
                  </li>
                </ul>
              </div>

              {/* List of Verbatim Subjective Questionnaire Feedback */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-rose-600" />
                    <span>Kutipan Pendapat Subjektif &amp; Hasil Anamnesis Responden ({customSubjectiveFeedback.length} Responden):</span>
                  </h4>
                  <span className="text-[10px] font-bold text-slate-400 italic">
                    Scroll internal container untuk selengkapnya
                  </span>
                </div>

                {/* SCROLLABLE CONTAINER MAX-H-80 */}
                <div className="max-h-80 overflow-y-auto pr-1.5 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {customSubjectiveFeedback.map((fb, idx) => (
                      <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5 relative overflow-hidden">
                        <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700 pb-2">
                          <span className="font-extrabold text-slate-800 dark:text-slate-100 text-xs">
                            {fb.respondentName}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                            Grup: {fb.varXCategory}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-400 font-extrabold uppercase block">Keluhan Utama (Anamnesis):</span>
                            <p className="italic text-slate-700 dark:text-slate-300 font-semibold bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200/50 dark:border-slate-800">
                              "{fb.complaintText}"
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                            <div>
                              <span className="text-[9px] text-slate-400 font-extrabold uppercase block">Kendala Subjektif:</span>
                              <span className="text-slate-600 dark:text-slate-300 font-medium">{fb.perceivedBarrier}</span>
                            </div>
                            <div>
                              <span className="text-[9px] text-slate-400 font-extrabold uppercase block">Kebiasaan Gosok Gigi:</span>
                              <span className="text-slate-600 dark:text-slate-300 font-medium">{fb.oralHygieneHabit}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

        </>
      )}

      {/* Modal: Add New Qualitative Questionnaire Item */}
      {showQuestionnaireModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form 
            onSubmit={handleAddQualitativeFeedback}
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 animate-scaleIn"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                <MessageSquareQuote className="w-5 h-5 text-rose-600" />
                <span>Input Pendapat Kuesioner Responden</span>
              </h3>
              <button 
                type="button"
                onClick={() => setShowQuestionnaireModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-extrabold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                  Nama &amp; Usia Responden:
                </label>
                <input 
                  type="text" 
                  required
                  placeholder="Misal: Bambang (34 thn)" 
                  value={newFeedbackName}
                  onChange={(e) => setNewFeedbackName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                />
              </div>

              <div>
                <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                  Kelompok Umur / Kategori:
                </label>
                <select 
                  value={newFeedbackGroupX}
                  onChange={(e) => setNewFeedbackGroupX(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  <option value="5-10">5-10 Tahun</option>
                  <option value="10-18">10-18 Tahun</option>
                  <option value="18-60">18-60 Tahun</option>
                  <option value="60+">&gt; 60 Tahun</option>
                </select>
              </div>

              <div>
                <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                  Keluhan Utama Subjektif (Anamnesis):
                </label>
                <textarea 
                  required
                  rows={2}
                  placeholder="Misal: Gigi ngilu saat dingin dan sering pusing saat mengunyah..." 
                  value={newFeedbackComplaint}
                  onChange={(e) => setNewFeedbackComplaint(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                />
              </div>

              <div>
                <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                  Kendala / Hambatan Subjektif Berobat:
                </label>
                <input 
                  type="text" 
                  placeholder="Misal: Takut disuntik bius / Terbentur jam kerja..." 
                  value={newFeedbackBarrier}
                  onChange={(e) => setNewFeedbackBarrier(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                />
              </div>

              <div>
                <label className="font-extrabold text-slate-700 dark:text-slate-300 block mb-1">
                  Kebiasaan Perawatan Gigi Harian:
                </label>
                <input 
                  type="text" 
                  placeholder="Misal: Sikat gigi 1x pagi hari saja..." 
                  value={newFeedbackHabit}
                  onChange={(e) => setNewFeedbackHabit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowQuestionnaireModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-xs"
              >
                Simpan Pendapat Kualitatif
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
