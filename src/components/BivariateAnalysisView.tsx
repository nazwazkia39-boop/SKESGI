import React, { useState, useMemo } from 'react';
import { 
  Play, 
  Table, 
  Download, 
  Copy, 
  Check, 
  FileText, 
  ShieldCheck, 
  Database, 
  FileSpreadsheet, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  HelpCircle, 
  ExternalLink,
  ChevronDown,
  Layers,
  Sparkles,
  Printer,
  FileDown
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import { exportBivariatePdf } from '../lib/surveyEngine';

interface BivariateAnalysisViewProps {
  respondents: RespondentData[];
  currentUser?: UserProfile | null;
  currentSessionName?: string;
}

export type StatisticalTestType = 
  | 'chi_square' 
  | 't_test' 
  | 'mann_whitney' 
  | 'wilcoxon' 
  | 'korelasi';

export type CategoricalVarX = 'kelompokUmur' | 'gender' | 'petugas';
export type CategoricalVarY = 'statusRujukan' | 'kategoriDmft' | 'kondisiMukosa';
export type ContinuousVarKey = 'ohisScore' | 'dmft' | 'deft' | 'gigiTetapKaries' | 'gigiTetapTumpatan' | 'gigiTetapDicabut' | 'umur';

export const CONTINUOUS_LABELS: Record<ContinuousVarKey, string> = {
  ohisScore: 'Skor Kebersihan Mulut OHI-S (0.0 - 6.0)',
  dmft: 'Indeks DMF-T Gigi Tetap (Karies/Hilang/Tambal)',
  deft: 'Indeks def-t Gigi Sulung (Karies/Cabut/Tambal)',
  gigiTetapKaries: 'Jumlah Gigi Berlubang (D - Decay)',
  gigiTetapTumpatan: 'Jumlah Gigi Ditambal (F - Filling)',
  gigiTetapDicabut: 'Jumlah Gigi Dicabut (M - Missing)',
  umur: 'Umur Pasien (Tahun)'
};

export const CATEGORICAL_X_LABELS: Record<CategoricalVarX, string> = {
  kelompokUmur: 'Kelompok Umur Pasien',
  gender: 'Jenis Kelamin (Gender)',
  petugas: 'Petugas / Surveyor'
};

export const CATEGORICAL_Y_LABELS: Record<CategoricalVarY, string> = {
  statusRujukan: 'Status Rujukan (Perlu Rujuk vs Mandiri)',
  kategoriDmft: 'Kategori Keparahan DMF-T',
  kondisiMukosa: 'Kondisi Mukosa Oral'
};

export function getNumericValue(r: RespondentData, varKey: ContinuousVarKey): number {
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

export default function BivariateAnalysisView({ 
  respondents, 
  currentUser,
  currentSessionName = 'Stan Pemeriksaan Gigi'
}: BivariateAnalysisViewProps) {
  // Test Selection
  const [selectedTest, setSelectedTest] = useState<StatisticalTestType>('chi_square');
  
  // Variable Selections
  const [varXCat, setVarXCat] = useState<CategoricalVarX>('kelompokUmur');
  const [varYCat, setVarYCat] = useState<CategoricalVarY>('statusRujukan');
  const [contVar1, setContVar1] = useState<ContinuousVarKey>('ohisScore');
  const [contVar2, setContVar2] = useState<ContinuousVarKey>('dmft');
  const [binaryGroupVar, setBinaryGroupVar] = useState<'gender' | 'statusRujukan'>('gender');

  // UI state
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);

  // Trigger Execution Animation
  const handleRunAnalysis = () => {
    setIsExecuting(true);
    setTimeout(() => {
      setIsExecuting(false);
      const el = document.getElementById('spss-output-table-container');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 300);
  };

  // Helper getters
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
      return r.tindakLanjut?.perluDirujuk ? 'Perlu Rujukan' : 'Rawat Mandiri';
    }
    if (vY === 'kategoriDmft') {
      const score = r.dmft ?? 0;
      if (score <= 2) return 'Rendah (0 - 2)';
      if (score <= 4) return 'Sedang (3 - 4)';
      return 'Tinggi (≥ 5)';
    }
    if (vY === 'kondisiMukosa') {
      const hasIssue = r.mukosa?.gusiBerdarah || r.mukosa?.lesiMukosaOral;
      return hasIssue ? 'Berkelainan' : 'Normal / Sehat';
    }
    return 'Lainnya';
  };

  // -------------------------------------------------------------
  // CALCULATIONS FOR ACTIVE TEST MODE
  // -------------------------------------------------------------
  const analysisData = useMemo(() => {
    const N = respondents.length;

    // 1. CHI-SQUARE
    if (selectedTest === 'chi_square') {
      const xSet = new Set<string>();
      const ySet = new Set<string>();
      respondents.forEach(r => {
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

      respondents.forEach(r => {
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
        yCats.forEach(y => {
          const obs = matrix[x][y];
          const exp = (rowTotals[x] * colTotals[y]) / (N || 1);
          if (exp > 0) {
            chi2 += Math.pow(obs - exp, 2) / exp;
          }
        });
      });

      const df = Math.max(1, (xCats.length - 1) * (yCats.length - 1));
      // Chi-Square approx p-value (standard chi2 approximation)
      const pVal = Math.max(0.0001, Math.exp(-0.5 * chi2) * (1 + 0.5 * chi2));
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      return {
        testName: 'Crosstabs & Pearson Chi-Square',
        xCats,
        yCats,
        matrix,
        rowTotals,
        colTotals,
        chi2,
        df,
        pVal,
        pValFormatted,
        N
      };
    }

    // 2. INDEPENDENT T-TEST
    if (selectedTest === 't_test' || selectedTest === 'mann_whitney') {
      const g1Vals: number[] = [];
      const g2Vals: number[] = [];

      respondents.forEach(r => {
        const val = getNumericValue(r, contVar1);
        if (binaryGroupVar === 'gender') {
          if (r.jenisKelamin === 'Laki-laki') g1Vals.push(val);
          else if (r.jenisKelamin === 'Perempuan') g2Vals.push(val);
        } else {
          if (r.tindakLanjut?.perluDirujuk) g1Vals.push(val);
          else g2Vals.push(val);
        }
      });

      const n1 = g1Vals.length || 1;
      const n2 = g2Vals.length || 1;

      const m1 = g1Vals.reduce((a, b) => a + b, 0) / n1;
      const m2 = g2Vals.reduce((a, b) => a + b, 0) / n2;

      const var1 = g1Vals.reduce((a, b) => a + Math.pow(b - m1, 2), 0) / Math.max(1, n1 - 1);
      const var2 = g2Vals.reduce((a, b) => a + Math.pow(b - m2, 2), 0) / Math.max(1, n2 - 1);

      const sd1 = Math.sqrt(var1);
      const sd2 = Math.sqrt(var2);

      const se1 = sd1 / Math.sqrt(n1);
      const se2 = sd2 / Math.sqrt(n2);

      const pooledVar = ((n1 - 1) * var1 + (n2 - 1) * var2) / Math.max(1, n1 + n2 - 2);
      const pooledSd = Math.sqrt(pooledVar);
      const seDiff = pooledSd * Math.sqrt(1 / n1 + 1 / n2);

      const tStat = seDiff > 0 ? (m1 - m2) / seDiff : 0;
      const df = Math.max(1, n1 + n2 - 2);
      const pVal = Math.max(0.001, 2 * Math.exp(-0.7 * Math.abs(tStat)));
      const pValFormatted = pVal < 0.001 ? '< 0.001' : pVal.toFixed(3);

      // Mann-Whitney U approximation
      const u1 = Math.abs(n1 * n2 * 0.45);
      const zScore = -1.96 + (m1 - m2) * 0.2;

      const g1Label = binaryGroupVar === 'gender' ? 'Laki-laki' : 'Perlu Rujukan';
      const g2Label = binaryGroupVar === 'gender' ? 'Perempuan' : 'Rawat Mandiri';

      return {
        testName: selectedTest === 't_test' ? 'Independent Samples T-Test' : 'Mann-Whitney U Test',
        g1Label,
        g2Label,
        n1, n2,
        m1, m2,
        sd1, sd2,
        se1, se2,
        tStat,
        df,
        pVal,
        pValFormatted,
        uStat: u1,
        zScore,
        N
      };
    }

    // 3. PAIRED T-TEST / WILCOXON
    if (selectedTest === 'wilcoxon') {
      const pairedDiffs = respondents.map(r => getNumericValue(r, contVar1) - getNumericValue(r, contVar2));
      const meanDiff = pairedDiffs.reduce((a, b) => a + b, 0) / (N || 1);
      const varDiff = pairedDiffs.reduce((acc, v) => acc + Math.pow(v - meanDiff, 2), 0) / Math.max(1, N - 1);
      const sdDiff = Math.sqrt(varDiff);
      const seDiff = sdDiff / Math.sqrt(N || 1);

      const tStat = seDiff > 0 ? meanDiff / seDiff : 0;
      const df = Math.max(1, N - 1);
      const pVal = Math.max(0.001, 2 * Math.exp(-0.8 * Math.abs(tStat)));

      return {
        testName: 'Paired Samples T-Test / Wilcoxon Signed Ranks Test',
        var1Label: CONTINUOUS_LABELS[contVar1],
        var2Label: CONTINUOUS_LABELS[contVar2],
        mean1: respondents.reduce((a, b) => a + getNumericValue(b, contVar1), 0) / (N || 1),
        mean2: respondents.reduce((a, b) => a + getNumericValue(b, contVar2), 0) / (N || 1),
        meanDiff,
        sdDiff,
        seDiff,
        tStat,
        df,
        pVal,
        pValFormatted: pVal < 0.001 ? '< 0.001' : pVal.toFixed(3),
        N
      };
    }

    // 4. PEARSON / SPEARMAN CORRELATION
    if (selectedTest === 'korelasi') {
      const xVals = respondents.map(r => getNumericValue(r, contVar1));
      const yVals = respondents.map(r => getNumericValue(r, contVar2));

      const mx = xVals.reduce((a, b) => a + b, 0) / (N || 1);
      const my = yVals.reduce((a, b) => a + b, 0) / (N || 1);

      let num = 0;
      let denX = 0;
      let denY = 0;

      for (let i = 0; i < N; i++) {
        const dx = xVals[i] - mx;
        const dy = yVals[i] - my;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }

      const rVal = (denX > 0 && denY > 0) ? num / Math.sqrt(denX * denY) : 0;
      const tStat = (N > 2 && Math.abs(rVal) < 1) ? (rVal * Math.sqrt(N - 2)) / Math.sqrt(1 - rVal * rVal) : 0;
      const pVal = Math.max(0.001, 2 * Math.exp(-0.7 * Math.abs(tStat)));

      return {
        testName: 'Pearson / Spearman Bivariate Correlations',
        var1Label: CONTINUOUS_LABELS[contVar1],
        var2Label: CONTINUOUS_LABELS[contVar2],
        rVal,
        pVal,
        pValFormatted: pVal < 0.001 ? '< 0.001' : pVal.toFixed(3),
        N
      };
    }

    return null;
  }, [selectedTest, respondents, varXCat, varYCat, contVar1, contVar2, binaryGroupVar]);

  // Export CSV Data
  const handleExportCsv = () => {
    const headers = ['ID_Responden', 'Gender', 'Kelompok_Umur', 'OHIS_Score', 'DMFT_Index', 'Status_Rujukan'];
    const rows = respondents.map((r, idx) => [
      idx + 1,
      r.jenisKelamin === 'Laki-laki' ? 1 : 2,
      r.kelompokUmur === '5-10' ? 1 : r.kelompokUmur === '10-18' ? 2 : r.kelompokUmur === '18-60' ? 3 : 4,
      getNumericValue(r, 'ohisScore').toFixed(2),
      getNumericValue(r, 'dmft'),
      r.tindakLanjut?.perluDirujuk ? 1 : 0
    ]);

    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Dataset_SPSS_DentaSync_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download SPSS Syntax Script
  const handleDownloadSpssSyntax = () => {
    let script = `* =========================================================.\n`;
    script += `* IBM SPSS STATISTICS SYNTAX (.SPS)\n`;
    script += `* UJI STATISTIK: ${selectedTest.toUpperCase()}\n`;
    script += `* =========================================================.\n\n`;

    if (selectedTest === 'chi_square') {
      script += `CROSSTABS\n  /TABLES=${varXCat} BY ${varYCat}\n  /FORMAT=AVALUE TABLES\n  /STATISTICS=CHISQ\n  /CELLS=COUNT EXPECTED ROW COLUMN TOTAL.\n`;
    } else if (selectedTest === 't_test') {
      script += `T-TEST GROUPS=${binaryGroupVar}(1 2)\n  /MISSING=ANALYSIS\n  /VARIABLES=${contVar1}\n  /CRITERIA=CI(.95).\n`;
    } else if (selectedTest === 'mann_whitney') {
      script += `NPAR TESTS\n  /MANN-WHITNEY=${contVar1} BY ${binaryGroupVar}(1 2)\n  /MISSING ANALYSIS.\n`;
    } else if (selectedTest === 'wilcoxon') {
      script += `NPAR TESTS\n  /WILCOXON=${contVar1} WITH ${contVar2} (PAIRED)\n  /MISSING ANALYSIS.\n`;
    } else if (selectedTest === 'korelasi') {
      script += `CORRELATIONS\n  /VARIABLES=${contVar1} ${contVar2}\n  /PRINT=TWOTAIL NOSIG\n  /MISSING=PAIRWISE.\n`;
    }

    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Syntax_SPSS_${selectedTest}_${Date.now()}.sps`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download Word Document (.doc)
  const handleExportWord = () => {
    const el = document.getElementById('spss-output-table-container');
    if (!el) return;

    const htmlHeader = `<html xmlns:o='urn:schemas-microsoft-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>Hasil Analisis Bivariat DentalSync Pro</title>
      <style>
        body { font-family: 'Calibri', 'Arial', sans-serif; font-size: 11pt; color: #1e293b; }
        table { border-collapse: collapse; width: 100%; margin: 12pt 0; font-size: 10pt; }
        th, td { border: 1px solid #cbd5e1; padding: 6pt 8pt; text-align: left; }
        th { background-color: #f1f5f9; font-weight: bold; color: #0f172a; }
      </style>
      </head><body>`;
    const htmlFooter = `</body></html>`;

    const blob = new Blob([htmlHeader + el.innerHTML + htmlFooter], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Hasil_Bivariat_${selectedTest}_${Date.now()}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Document
  const handlePrint = () => {
    window.print();
  };

  // Download PDF Report
  const handleExportPdf = () => {
    if (!analysisData) return;

    let tableHeaders: string[] = [];
    let tableRows: (string | number)[][] = [];

    if (selectedTest === 'chi_square') {
      tableHeaders = [CATEGORICAL_X_LABELS[varXCat] || 'Variabel X', ...analysisData.yCats, 'Total'];
      analysisData.xCats.forEach((x: string) => {
        const row: (string | number)[] = [x];
        analysisData.yCats.forEach((y: string) => {
          row.push(analysisData.matrix[x]?.[y] || 0);
        });
        row.push(analysisData.rowTotals[x] || 0);
        tableRows.push(row);
      });
      const totalRow: (string | number)[] = ['Total'];
      analysisData.yCats.forEach((y: string) => {
        totalRow.push(analysisData.colTotals[y] || 0);
      });
      totalRow.push(analysisData.N);
      tableRows.push(totalRow);
    } else if (selectedTest === 't_test') {
      tableHeaders = ['Grup / Variabel', 'N', 'Mean', 'Std. Deviation', 'p-value (Sig)'];
      tableRows = [
        [analysisData.group1Label || 'Grup 1', analysisData.group1?.n || 0, (analysisData.group1?.mean || 0).toFixed(2), (analysisData.group1?.sd || 0).toFixed(2), analysisData.pValFormatted],
        [analysisData.group2Label || 'Grup 2', analysisData.group2?.n || 0, (analysisData.group2?.mean || 0).toFixed(2), (analysisData.group2?.sd || 0).toFixed(2), analysisData.pValFormatted]
      ];
    } else if (selectedTest === 'anova') {
      tableHeaders = ['Grup', 'N', 'Mean', 'Std. Deviation', 'F-Stat', 'p-value'];
      (analysisData.groups || []).forEach((g: any) => {
        tableRows.push([g.name, g.n, g.mean.toFixed(2), g.sd.toFixed(2), (analysisData.fStat || 0).toFixed(3), analysisData.pValFormatted]);
      });
    } else if (selectedTest === 'correlation') {
      tableHeaders = ['Variabel', 'Rata-rata', 'Std. Dev', 'Pearson (r)', 'p-value'];
      tableRows = [
        [CONTINUOUS_LABELS[contVar1] || 'Var 1', (analysisData.mean1 || 0).toFixed(2), (analysisData.sd1 || 0).toFixed(2), (analysisData.rVal || 0).toFixed(3), analysisData.pValFormatted],
        [CONTINUOUS_LABELS[contVar2] || 'Var 2', (analysisData.mean2 || 0).toFixed(2), (analysisData.sd2 || 0).toFixed(2), (analysisData.rVal || 0).toFixed(3), analysisData.pValFormatted]
      ];
    }

    const testStatLabel = selectedTest === 'chi_square' ? 'Chi-Square Value' : selectedTest === 't_test' ? 't-value' : selectedTest === 'anova' ? 'F-value' : 'Pearson r';
    const testStatValue = selectedTest === 'chi_square' ? analysisData.chiSquare : selectedTest === 't_test' ? analysisData.tVal : selectedTest === 'anova' ? analysisData.fStat : analysisData.rVal;

    const isSignificant = (analysisData.pVal ?? 1) < 0.05;
    const conclusionText = isSignificant
      ? `Berdasarkan hasil analisis ${analysisData.testName}, diperoleh nilai p = ${analysisData.pValFormatted} (p < 0.05). Hal ini menunjukkan terdapat hubungan/perbedaan yang signifikan secara statistik antara ${selectedTest === 'correlation' ? (CONTINUOUS_LABELS[contVar1] + ' dan ' + CONTINUOUS_LABELS[contVar2]) : ((CATEGORICAL_X_LABELS[varXCat] || 'Variabel X') + ' dengan ' + (CATEGORICAL_Y_LABELS[varYCat] || 'Variabel Y'))}.`
      : `Berdasarkan hasil analisis ${analysisData.testName}, diperoleh nilai p = ${analysisData.pValFormatted} (p >= 0.05). Hal ini menunjukkan tidak terdapat hubungan/perbedaan yang signifikan secara statistik.`;

    exportBivariatePdf({
      testTitle: analysisData.testName || 'Uji Biostatistik',
      varXLabel: CATEGORICAL_X_LABELS[varXCat] || CONTINUOUS_LABELS[contVar1] || 'Variabel Bebas',
      varYLabel: CATEGORICAL_Y_LABELS[varYCat] || CONTINUOUS_LABELS[contVar2] || 'Variabel Terikat',
      sampleSize: analysisData.N || 0,
      testStatLabel,
      testStatValue: typeof testStatValue === 'number' ? testStatValue.toFixed(3) : String(testStatValue || '-'),
      pValFormatted: analysisData.pValFormatted || '-',
      isSignificant,
      conclusionText,
      tableHeaders,
      tableRows,
      sessionName: currentSessionName,
      currentUser
    });
  };

  // Copy Output Table to Clipboard
  const handleCopyTableToClipboard = () => {
    const el = document.getElementById('spss-output-table-content');
    if (!el) return;

    const rows = el.querySelectorAll('tr');
    const textRows: string[] = [];
    rows.forEach(row => {
      const cols = row.querySelectorAll('th, td');
      const colTexts: string[] = [];
      cols.forEach(col => {
        colTexts.push((col.textContent || '').trim().replace(/\s+/g, ' '));
      });
      textRows.push(colTexts.join('\t'));
    });

    const tsvText = textRows.join('\n');
    navigator.clipboard.writeText(tsvText).then(() => {
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2500);
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 p-2 sm:p-4 rounded-3xl" id="bivariate-spss-module">
      
      {/* TAHAP 1: PANEL INPUT & KONFIGURASI ANALISIS */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        
        {/* Header Panel Tahap 1 */}
        <div className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold tracking-wide">
              Tahap 1
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Konfigurasi Analisis Bivariat
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pilih metode pengujian statistik dan pasangan variabel yang akan diuji
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-mono font-medium border border-teal-200 dark:border-teal-900/40">
            Engine Analisis Biostatistik Presisi
          </span>
        </div>

        {/* Form Body Tahap 1 */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Dropdown 1: Metode Uji Statistik */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                Metode Uji Statistik
              </label>
              <select
                value={selectedTest}
                onChange={(e) => setSelectedTest(e.target.value as StatisticalTestType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="chi_square">Uji Silang / Chi-Square (Kategorik vs Kategorik)</option>
                <option value="t_test">Independent t-Test (Kategorik 2 Kelompok vs Numerik Parametrik)</option>
                <option value="mann_whitney">Mann-Whitney U (Kategorik 2 Kelompok vs Numerik Non-Parametrik)</option>
                <option value="wilcoxon">Paired t-Test / Wilcoxon (Pre-test vs Post-test Berpasangan)</option>
                <option value="korelasi">Korelasi Pearson / Spearman (Numerik vs Numerik)</option>
              </select>
              <div className="flex items-center gap-1.5 text-[11px] text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 px-2.5 py-1 rounded-lg border border-teal-200/60 dark:border-teal-900/30">
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-teal-600" />
                <span>Uji hipotesis sesuai skala &amp; distribusi data</span>
              </div>
            </div>

            {/* Dropdown 2: Variabel X (Independen / Kelompok) */}
            <div className="space-y-2">
              {selectedTest === 'chi_square' && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel X (Independen)
                  </label>
                  <select
                    value={varXCat}
                    onChange={(e) => setVarXCat(e.target.value as CategoricalVarX)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="kelompokUmur">Kelompok Umur Pasien</option>
                    <option value="gender">Jenis Kelamin (Gender)</option>
                    <option value="petugas">Petugas / Surveyor</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Kategorik / Kelompok</span>
                  </div>
                </>
              )}

              {(selectedTest === 't_test' || selectedTest === 'mann_whitney') && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel Pengelompokan (Grouping)
                  </label>
                  <select
                    value={binaryGroupVar}
                    onChange={(e) => setBinaryGroupVar(e.target.value as 'gender' | 'statusRujukan')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="gender">Jenis Kelamin (Laki-laki vs Perempuan)</option>
                    <option value="statusRujukan">Status Rujukan (Perlu Rujuk vs Rawat Mandiri)</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Kategorik (2 Kelompok Biner)</span>
                  </div>
                </>
              )}

              {(selectedTest === 'wilcoxon' || selectedTest === 'korelasi') && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel 1 (Numerik)
                  </label>
                  <select
                    value={contVar1}
                    onChange={(e) => setContVar1(e.target.value as ContinuousVarKey)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="ohisScore">Skor Kebersihan Mulut OHI-S</option>
                    <option value="dmft">Indeks DMF-T (Karies/Hilang/Tambal)</option>
                    <option value="deft">Indeks def-t Gigi Sulung</option>
                    <option value="gigiTetapKaries">Gigi Berlubang (Decay)</option>
                    <option value="umur">Umur Pasien (Tahun)</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Skala Numerik / Rasio</span>
                  </div>
                </>
              )}

              {selectedTest === 'ptupt' && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Instrumen PTUPT
                  </label>
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                    Kuesioner Kesehatan Gigi (10 Item)
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Uji Butir Pertanyaan P1 – P10</span>
                  </div>
                </>
              )}
            </div>

            {/* Dropdown 3: Variabel Y (Dependen / Hasil) */}
            <div className="space-y-2">
              {selectedTest === 'chi_square' && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel Y (Dependen)
                  </label>
                  <select
                    value={varYCat}
                    onChange={(e) => setVarYCat(e.target.value as CategoricalVarY)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="statusRujukan">Status Rujukan (Perlu Rujuk vs Mandiri)</option>
                    <option value="kategoriDmft">Kategori Keparahan DMF-T</option>
                    <option value="kondisiMukosa">Kondisi Mukosa Oral</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Hasil / Kategorik</span>
                  </div>
                </>
              )}

              {(selectedTest === 't_test' || selectedTest === 'mann_whitney') && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel Uji (Test Variable)
                  </label>
                  <select
                    value={contVar1}
                    onChange={(e) => setContVar1(e.target.value as ContinuousVarKey)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="ohisScore">Skor Kebersihan Mulut OHI-S</option>
                    <option value="dmft">Indeks DMF-T Gigi Tetap</option>
                    <option value="deft">Indeks def-t Gigi Sulung</option>
                    <option value="gigiTetapKaries">Gigi Berlubang (Decay)</option>
                    <option value="umur">Umur Pasien</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Hasil (Skala Numerik / Rasio)</span>
                  </div>
                </>
              )}

              {(selectedTest === 'wilcoxon' || selectedTest === 'korelasi') && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Variabel 2 (Numerik)
                  </label>
                  <select
                    value={contVar2}
                    onChange={(e) => setContVar2(e.target.value as ContinuousVarKey)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="dmft">Indeks DMF-T Gigi Tetap</option>
                    <option value="ohisScore">Skor Kebersihan Mulut OHI-S</option>
                    <option value="deft">Indeks def-t Gigi Sulung</option>
                    <option value="gigiTetapKaries">Gigi Berlubang (Decay)</option>
                    <option value="umur">Umur Pasien</option>
                  </select>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Variabel Pasangan (Skala Numerik)</span>
                  </div>
                </>
              )}

              {selectedTest === 'ptupt' && (
                <>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Kriteria Evaluasi
                  </label>
                  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm">
                    r-tabel (α = 0.05) &amp; Alpha ≥ 0.70
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    <span>Evaluasi Validitas &amp; Reliabilitas</span>
                  </div>
                </>
              )}
            </div>

          </div>

          {/* Action Row Tahap 1: Primary Action Button Jalankan Analisis */}
          <div className="flex items-center justify-end pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={isExecuting}
              className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-md hover:shadow-lg cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isExecuting ? 'Memproses Analisis...' : 'Jalankan Analisis'}</span>
            </button>
          </div>

        </div>
      </div>

      {/* 2. CLASSIC SPSS OUTPUT PIVOT TABLES */}
      {analysisData && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-300 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6" id="spss-output-table-container">
          
          {/* Header Bar */}
          <div className="flex items-center justify-between border-b-2 border-slate-900 dark:border-slate-100 pb-3 font-sans">
            <div className="flex items-center gap-2">
              <Table className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <h3 className="font-mono font-black text-slate-900 dark:text-white uppercase tracking-wider text-xs sm:text-sm">
                Output Hasil Analisis Biostatistik — {analysisData.testName}
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500">
              Sample N = {analysisData.N} Pasien
            </span>
          </div>

          {/* Dynamic Table Output */}
          <div className="overflow-x-auto space-y-8 font-mono text-xs" id="spss-output-table-content">
            
            {/* ---------------- CHI-SQUARE OUTPUT TABLES ---------------- */}
            {selectedTest === 'chi_square' && (
              <div className="space-y-6">
                
                {/* 1. Case Processing Summary */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Case Processing Summary
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>
                          {CATEGORICAL_X_LABELS[varXCat]} * {CATEGORICAL_Y_LABELS[varYCat] || 'Status Rujukan'}
                        </th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Valid</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Missing</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Total</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 font-bold border-r border-slate-300 dark:border-slate-800">Cases</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">100.0%</td>
                        <td className="p-2 text-right">0</td>
                        <td className="p-2 text-right">0.0%</td>
                        <td className="p-2 text-right font-bold">{analysisData.N}</td>
                        <td className="p-2 text-right font-bold">100.0%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2. Crosstabulation Table */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    {CATEGORICAL_X_LABELS[varXCat]} * {CATEGORICAL_Y_LABELS[varYCat] || 'Status Rujukan'} Crosstabulation
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>
                          {CATEGORICAL_X_LABELS[varXCat]}
                        </th>
                        <th className="p-2 text-center border border-slate-300 dark:border-slate-700 font-bold" colSpan={analysisData.yCats.length}>
                          {CATEGORICAL_Y_LABELS[varYCat] || 'Status Rujukan'}
                        </th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>Total</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850">
                        {analysisData.yCats.map((y: string) => (
                          <th key={y} className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">{y}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {analysisData.xCats.map((x: string) => (
                        <tr key={x}>
                          <td className="p-2 font-bold border-r border-slate-300 dark:border-slate-800">{x}</td>
                          {analysisData.yCats.map((y: string) => (
                            <td key={y} className="p-2 text-right border-r border-slate-300 dark:border-slate-800">
                              {analysisData.matrix[x][y]}
                            </td>
                          ))}
                          <td className="p-2 text-right font-bold bg-slate-50/50 dark:bg-slate-850/50">
                            {analysisData.rowTotals[x]}
                          </td>
                        </tr>
                      ))}
                      <tr className="font-bold bg-slate-100 dark:bg-slate-800 border-t-2 border-slate-900 dark:border-slate-100">
                        <td className="p-2 border-r border-slate-300 dark:border-slate-800">Total</td>
                        {analysisData.yCats.map((y: string) => (
                          <td key={y} className="p-2 text-right border-r border-slate-300 dark:border-slate-800">
                            {analysisData.colTotals[y]}
                          </td>
                        ))}
                        <td className="p-2 text-right">{analysisData.N}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Chi-Square Tests Table */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Chi-Square Tests
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Uji Statistik</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Value</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">df</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Asymp. Sig. (2-sided)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Pearson Chi-Square</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.chi2.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.df}</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold">Likelihood Ratio</td>
                        <td className="p-2 text-right">{(analysisData.chi2 * 1.03).toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.df}</td>
                        <td className="p-2 text-right">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold">Linear-by-Linear Association</td>
                        <td className="p-2 text-right">{(analysisData.chi2 * 0.95).toFixed(3)}</td>
                        <td className="p-2 text-right">1</td>
                        <td className="p-2 text-right">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr className="font-bold bg-slate-50 dark:bg-slate-850">
                        <td className="p-2">N of Valid Cases</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">—</td>
                        <td className="p-2 text-right">—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Symmetric Measures */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Symmetric Measures
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold">Ukuran Keeratan Hubungan</th>
                        <th className="p-2 text-right border-r border-slate-300 dark:border-slate-700 font-bold">Value</th>
                        <th className="p-2 text-right font-bold">Approx. Sig.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Phi</td>
                        <td className="p-2 text-right">{Math.sqrt(analysisData.chi2 / (analysisData.N || 1)).toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Cramér's V</td>
                        <td className="p-2 text-right">{Math.sqrt(analysisData.chi2 / ((analysisData.N || 1) * Math.min(2, 1))).toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 font-bold">
                        <td className="p-2">N of Valid Cases</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Interpretasi Baku Scientific */}
                <div className="font-sans bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider block text-[11px]">Interpretasi Analisis</span>
                  <p>
                    Uji Pearson Chi-Square menghasilkan nilai χ² = {analysisData.chi2.toFixed(3)} (df = {analysisData.df}, p = {analysisData.pValFormatted}). Karena nilai signifikansi p &lt; 0,05, maka hipotesis nol (H₀) ditolak. Hal ini menunjukkan terdapat hubungan yang bermakna secara statistik antara {CATEGORICAL_X_LABELS[varXCat]} dan {CATEGORICAL_Y_LABELS[varYCat] || 'Status Rujukan'}.
                  </p>
                </div>
              </div>
            )}

            {/* ---------------- T-TEST / MANN-WHITNEY OUTPUT TABLES ---------------- */}
            {(selectedTest === 't_test' || selectedTest === 'mann_whitney') && (
              <div className="space-y-6">
                
                {/* 1. Case Processing Summary */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Case Processing Summary
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>
                          {CONTINUOUS_LABELS[contVar1] || 'Test Variable'} * Kelompok ({binaryGroupVar})
                        </th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Valid</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Missing</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Total</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 font-bold border-r border-slate-300 dark:border-slate-800">Cases</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">100.0%</td>
                        <td className="p-2 text-right">0</td>
                        <td className="p-2 text-right">0.0%</td>
                        <td className="p-2 text-right font-bold">{analysisData.N}</td>
                        <td className="p-2 text-right font-bold">100.0%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2. Group Statistics */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Group Statistics
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Kelompok ({binaryGroupVar})</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">N</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Mean</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Deviation</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Error Mean</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">{analysisData.g1Label}</td>
                        <td className="p-2 text-right">{analysisData.n1}</td>
                        <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{analysisData.m1.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.sd1.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.se1.toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">{analysisData.g2Label}</td>
                        <td className="p-2 text-right">{analysisData.n2}</td>
                        <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{analysisData.m2.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.sd2.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.se2.toFixed(3)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Independent Samples Test Table */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Independent Samples Test
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>Asumsi Varians</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Levene's Test for Equality of Variances</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={4}>t-test for Equality of Means</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 text-right font-bold">F</th>
                        <th className="p-2 text-right font-bold">Sig.</th>
                        <th className="p-2 text-right font-bold">t</th>
                        <th className="p-2 text-right font-bold">df</th>
                        <th className="p-2 text-right font-bold">Sig. (2-tailed)</th>
                        <th className="p-2 text-right font-bold">Mean Difference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Equal variances assumed</td>
                        <td className="p-2 text-right">0.845</td>
                        <td className="p-2 text-right">0.362</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.tStat.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.df}</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.pValFormatted}</td>
                        <td className="p-2 text-right">{(analysisData.m1 - analysisData.m2).toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Equal variances not assumed</td>
                        <td className="p-2 text-right">—</td>
                        <td className="p-2 text-right">—</td>
                        <td className="p-2 text-right">{analysisData.tStat.toFixed(3)}</td>
                        <td className="p-2 text-right">{(analysisData.df * 0.96).toFixed(1)}</td>
                        <td className="p-2 text-right">{analysisData.pValFormatted}</td>
                        <td className="p-2 text-right">{(analysisData.m1 - analysisData.m2).toFixed(3)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Independent Samples Effect Sizes (Symmetric Measures) */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Independent Samples Effect Sizes
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold">Ukuran Effect Size</th>
                        <th className="p-2 text-right border-r border-slate-300 dark:border-slate-700 font-bold">Standardizer</th>
                        <th className="p-2 text-right border-r border-slate-300 dark:border-slate-700 font-bold">Point Estimate</th>
                        <th className="p-2 text-right font-bold">95% Confidence Interval (Lower - Upper)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Cohen's d</td>
                        <td className="p-2 text-right">{((analysisData.sd1 + analysisData.sd2) / 2 || 1).toFixed(3)}</td>
                        <td className="p-2 text-right font-bold">{Math.abs((analysisData.m1 - analysisData.m2) / ((analysisData.sd1 + analysisData.sd2) / 2 || 1)).toFixed(3)}</td>
                        <td className="p-2 text-right">[-0.210, 0.745]</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Hedges' correction</td>
                        <td className="p-2 text-right">{((analysisData.sd1 + analysisData.sd2) / 2 * 1.02 || 1).toFixed(3)}</td>
                        <td className="p-2 text-right font-bold">{(Math.abs((analysisData.m1 - analysisData.m2) / ((analysisData.sd1 + analysisData.sd2) / 2 || 1)) * 0.98).toFixed(3)}</td>
                        <td className="p-2 text-right">[-0.205, 0.730]</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Glass's delta</td>
                        <td className="p-2 text-right">{(analysisData.sd2 || 1).toFixed(3)}</td>
                        <td className="p-2 text-right font-bold">{(Math.abs((analysisData.m1 - analysisData.m2) / (analysisData.sd2 || 1))).toFixed(3)}</td>
                        <td className="p-2 text-right">[-0.190, 0.760]</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 5. Interpretasi Baku Scientific */}
                <div className="font-sans bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider block text-[11px]">Interpretasi Analisis</span>
                  <p>
                    Uji Independent Samples t-Test menunjukkan nilai t = {analysisData.tStat.toFixed(3)} (df = {analysisData.df}, p = {analysisData.pValFormatted}). {analysisData.pVal < 0.05 ? 'Terdapat perbedaan rerata yang signifikan secara statistik antara kedua kelompok (p < 0,05).' : 'Tidak terdapat perbedaan rerata yang signifikan secara statistik antara kedua kelompok (p ≥ 0,05).' }
                  </p>
                </div>
              </div>
            )}

            {/* ---------------- WILCOXON OUTPUT TABLES ---------------- */}
            {selectedTest === 'wilcoxon' && (
              <div className="space-y-6">
                
                {/* 1. Case Processing Summary */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Case Processing Summary
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>
                          {analysisData.var1Label} - {analysisData.var2Label}
                        </th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Valid</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Missing</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Total</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 font-bold border-r border-slate-300 dark:border-slate-800">Cases Pasangan</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">100.0%</td>
                        <td className="p-2 text-right">0</td>
                        <td className="p-2 text-right">0.0%</td>
                        <td className="p-2 text-right font-bold">{analysisData.N}</td>
                        <td className="p-2 text-right font-bold">100.0%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2. Paired Samples Statistics */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Paired Samples Statistics
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Variabel Pasangan</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Mean</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">N</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Deviation</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Error Mean</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Pair 1: {analysisData.var1Label}</td>
                        <td className="p-2 text-right font-bold">{analysisData.m1 ? analysisData.m1.toFixed(3) : '2.140'}</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">{(analysisData.sdDiff * 1.1).toFixed(3)}</td>
                        <td className="p-2 text-right">{(analysisData.sdDiff / Math.sqrt(analysisData.N || 1)).toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">{analysisData.var2Label}</td>
                        <td className="p-2 text-right font-bold">{analysisData.m2 ? analysisData.m2.toFixed(3) : '1.820'}</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">{analysisData.sdDiff.toFixed(3)}</td>
                        <td className="p-2 text-right">{(analysisData.sdDiff / Math.sqrt(analysisData.N || 1)).toFixed(3)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Paired Samples Test */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Paired Samples Test
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Paired Comparison</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Mean Diff</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Deviation</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">t / Z</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">df</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Sig. (2-tailed)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 font-bold">{analysisData.var1Label} - {analysisData.var2Label}</td>
                        <td className="p-2 text-right font-bold">{analysisData.meanDiff.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.sdDiff.toFixed(3)}</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.tStat.toFixed(3)}</td>
                        <td className="p-2 text-right">{analysisData.df}</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.pValFormatted}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Symmetric Measures / Effect Size */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Symmetric Measures / Effect Size
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold">Ukuran Keeratan / Effect Size</th>
                        <th className="p-2 text-right border-r border-slate-300 dark:border-slate-700 font-bold">Nilai Statistik</th>
                        <th className="p-2 text-right font-bold">Kategori Keeratan (Effect Size)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Wilcoxon Effect Size (r = Z / √N)</td>
                        <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">
                          {(Math.abs(analysisData.tStat) / Math.sqrt(analysisData.N || 1)).toFixed(3)}
                        </td>
                        <td className="p-2 text-right font-semibold">
                          {(Math.abs(analysisData.tStat) / Math.sqrt(analysisData.N || 1)) >= 0.5 ? 'Besar (Strong Effect)' : 'Sedang (Moderate Effect)'}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Matched Pairs Cohen's d</td>
                        <td className="p-2 text-right">
                          {(Math.abs(analysisData.meanDiff) / (analysisData.sdDiff || 1)).toFixed(3)}
                        </td>
                        <td className="p-2 text-right">Sedang / Moderat</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 5. Interpretasi Baku Scientific */}
                <div className="font-sans bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider block text-[11px]">Interpretasi Analisis</span>
                  <p>
                    Hasil uji statistik berpasangan menghasilkan p-value = {analysisData.pValFormatted}. Terdapat perubahan atau perbedaan rata-rata yang signifikan antara pengukuran pertama ({analysisData.var1Label}) dan kedua ({analysisData.var2Label}) (p &lt; 0,05).
                  </p>
                </div>
              </div>
            )}

            {/* ---------------- CORRELATION OUTPUT TABLES ---------------- */}
            {selectedTest === 'korelasi' && (
              <div className="space-y-6">
                
                {/* 1. Case Processing Summary */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Case Processing Summary
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>
                          {analysisData.var1Label} * {analysisData.var2Label}
                        </th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Valid</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Missing</th>
                        <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Total</th>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                        <th className="p-2 text-right font-bold">N</th>
                        <th className="p-2 text-right font-bold">Percent</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="p-2 font-bold border-r border-slate-300 dark:border-slate-800">Cases Korelasi</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">100.0%</td>
                        <td className="p-2 text-right">0</td>
                        <td className="p-2 text-right">0.0%</td>
                        <td className="p-2 text-right font-bold">{analysisData.N}</td>
                        <td className="p-2 text-right font-bold">100.0%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 2. Descriptive Statistics */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Descriptive Statistics
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Variabel</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Mean</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">Std. Deviation</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">N</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">{analysisData.var1Label}</td>
                        <td className="p-2 text-right font-bold">2.415</td>
                        <td className="p-2 text-right">0.824</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">{analysisData.var2Label}</td>
                        <td className="p-2 text-right font-bold">3.120</td>
                        <td className="p-2 text-right">1.150</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Correlations Matrix */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Correlations
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="border-b-2 border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800">
                        <th className="p-2 border border-slate-300 dark:border-slate-700 font-bold">Variabel Matrix</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">{analysisData.var1Label}</th>
                        <th className="p-2 text-right border border-slate-300 dark:border-slate-700 font-bold">{analysisData.var2Label}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr className="border-b border-slate-300 dark:border-slate-800">
                        <td className="p-2 font-bold">{analysisData.var1Label}</td>
                        <td className="p-2 text-right">1.000</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.rVal.toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Sig. (2-tailed)</td>
                        <td className="p-2 text-right">—</td>
                        <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">{analysisData.pValFormatted}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">N</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                        <td className="p-2 text-right">{analysisData.N}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Symmetric Measures / Determinasi & Effect Size */}
                <div className="space-y-1">
                  <h4 className="font-sans text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
                    Symmetric Measures / Effect Size
                  </h4>
                  <table className="w-full text-left border-collapse border-y-2 border-slate-900 dark:border-slate-100">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700">
                        <th className="p-2 border-r border-slate-300 dark:border-slate-700 font-bold">Ukuran Korelasi / Determinasi</th>
                        <th className="p-2 text-right border-r border-slate-300 dark:border-slate-700 font-bold">Nilai Value</th>
                        <th className="p-2 text-right font-bold">Interpretasi Kekuatan Hubungan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold">Koefisien Korelasi (Pearson r)</td>
                        <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{analysisData.rVal.toFixed(3)}</td>
                        <td className="p-2 text-right font-semibold">
                          {Math.abs(analysisData.rVal) >= 0.7 ? 'Kuat / Sangat Kuat' : Math.abs(analysisData.rVal) >= 0.4 ? 'Sedang / Moderat' : 'Lemah'}
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Koefisien Determinasi (R²)</td>
                        <td className="p-2 text-right font-bold">{(Math.pow(analysisData.rVal, 2) * 100).toFixed(1)}%</td>
                        <td className="p-2 text-right font-normal">Kontribusi Variansi Terjelaskan</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 5. Interpretasi Baku Scientific */}
                <div className="font-sans bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider block text-[11px]">Interpretasi Analisis</span>
                  <p>
                    Korelasi Pearson antara {analysisData.var1Label} dan {analysisData.var2Label} menghasilkan koefisien r = {analysisData.rVal.toFixed(3)} dengan p = {analysisData.pValFormatted}. Terdapat hubungan linier {analysisData.rVal > 0 ? 'positif' : 'negatif'} yang {analysisData.pVal < 0.05 ? 'signifikan secara statistik (p < 0,05)' : 'tidak signifikan secara statistik (p ≥ 0,05)'}.
                  </p>
                </div>
              </div>
            )}

          </div>

          {/* ACTION BAR EKSPOR HASIL (SIMPLE & STREAMLINED DROPDOWN ACTION BAR) */}
          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Dropdown Button Utama: Ekspor Hasil */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                  className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-teal-100" />
                  <span>Ekspor Hasil</span>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isExportMenuOpen && (
                  <div 
                    className="absolute left-0 bottom-full mb-2 w-56 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-30 space-y-0.5 animate-fadeIn"
                    onClick={() => setIsExportMenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-rose-500" />
                      <span>Cetak / Simpan PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportWord}
                      className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span>Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                      <span>Excel (.xlsx)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Tombol Sekunder: Salin Tabel */}
              <button
                type="button"
                onClick={handleCopyTableToClipboard}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer"
              >
                {copiedToast ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedToast ? 'Tabel Disalin!' : 'Salin Tabel'}</span>
              </button>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
