import React, { useState, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { 
  TrendingUp, Users, ShieldAlert, FileText, Printer, Filter, 
  Stethoscope, Activity, Sparkles, Eye, X, CheckCircle2,
  FileSpreadsheet, FileDown, RefreshCw, AlertCircle
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

interface StatistikViewProps {
  respondents: RespondentData[];
  currentUser: UserProfile | null;
  currentSessionName: string;
}

export default function StatistikView({ respondents, currentUser, currentSessionName }: StatistikViewProps) {
  // Filter States
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [genderFilter, setGenderFilter] = useState<string>('all');
  const [ageGroupFilter, setAgeGroupFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('');
  const [examinerFilter, setExaminerFilter] = useState<string>('all');
  
  // Modal Preview State
  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);

  // Extract unique examiners for filter dropdown
  const uniqueExaminers = useMemo(() => {
    const list = new Set<string>();
    respondents.forEach(r => {
      if (r.consent?.examinerName) list.add(r.consent.examinerName);
      else if (r.createdBy) list.add(r.createdBy);
    });
    return Array.from(list);
  }, [respondents]);

  // Filtered Respondents
  const filteredData = useMemo(() => {
    return respondents.filter(r => {
      if (startDate && r.tanggalInput < startDate) return false;
      if (endDate && r.tanggalInput > endDate) return false;
      if (genderFilter !== 'all' && r.jenisKelamin !== genderFilter) return false;
      if (ageGroupFilter !== 'all' && r.kelompokUmur !== ageGroupFilter) return false;
      if (locationFilter.trim() && r.alamat) {
        if (!r.alamat.toLowerCase().includes(locationFilter.toLowerCase())) return false;
      }
      if (examinerFilter !== 'all') {
        const examiner = r.consent?.examinerName || r.createdBy || '';
        if (examiner !== examinerFilter) return false;
      }
      return true;
    });
  }, [respondents, startDate, endDate, genderFilter, ageGroupFilter, locationFilter, examinerFilter]);

  // Reset Filters
  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setGenderFilter('all');
    setAgeGroupFilter('all');
    setLocationFilter('');
    setExaminerFilter('all');
  };

  // Descriptive Statistics Calculation
  const stats = useMemo(() => {
    const total = filteredData.length;
    if (total === 0) {
      return {
        total: 0,
        gender: { male: 0, female: 0, malePct: 0, femalePct: 0 },
        ageGroup: { '5-10': 0, '10-18': 0, '18-60': 0, '60+': 0 },
        ohis: { mean: 0, min: 0, max: 0, baik: 0, sedang: 0, buruk: 0, baikPct: 0, sedangPct: 0, burukPct: 0 },
        indices: { meanDmft: 0, meanDeft: 0, meanD: 0, meanM: 0, meanF: 0, meand: 0, meane: 0, meanf: 0 },
        referral: { totalReferred: 0, referredPct: 0, destinations: {} as Record<string, number> },
        diagnoses: {} as Record<string, number>,
        treatments: {} as Record<string, number>,
        examiners: {} as Record<string, number>,
        dateTrends: [] as { date: string; count: number }[],
      };
    }

    let maleCount = 0;
    let femaleCount = 0;
    const ageGroupCount: Record<string, number> = { '5-10': 0, '10-18': 0, '18-60': 0, '60+': 0 };

    let sumOhis = 0;
    let minOhis = Infinity;
    let maxOhis = -Infinity;
    let baikCount = 0;
    let sedangCount = 0;
    let burukCount = 0;

    let sumDmft = 0;
    let sumDeft = 0;
    let sumD = 0, sumM = 0, sumF = 0;
    let sumd = 0, sume = 0, sumf = 0;

    let referredCount = 0;
    const refDestinations: Record<string, number> = {};
    const diagMap: Record<string, number> = {};
    const treatMap: Record<string, number> = {};
    const examinerMap: Record<string, number> = {};
    const dateMap: Record<string, number> = {};

    filteredData.forEach(r => {
      // Gender
      if (r.jenisKelamin === 'Laki-laki') maleCount++;
      else if (r.jenisKelamin === 'Perempuan') femaleCount++;

      // Age group
      if (r.kelompokUmur) {
        ageGroupCount[r.kelompokUmur] = (ageGroupCount[r.kelompokUmur] || 0) + 1;
      }

      // OHI-S
      const score = r.ohis?.ohisScore ?? (r.ohis ? r.ohis.dis + r.ohis.cis : 0);
      sumOhis += score;
      if (score < minOhis) minOhis = score;
      if (score > maxOhis) maxOhis = score;

      const kat = r.ohis?.kategori || (score <= 1.2 ? 'Baik' : score <= 3.0 ? 'Sedang' : 'Buruk');
      if (kat === 'Baik') baikCount++;
      else if (kat === 'Sedang') sedangCount++;
      else if (kat === 'Buruk') burukCount++;

      // Indices
      sumDmft += r.dmft || 0;
      sumDeft += r.deft || 0;

      if (r.gigiTetap) {
        sumD += r.gigiTetap.karies || 0;
        sumM += r.gigiTetap.dicabutKaries || 0;
        sumF += r.gigiTetap.tumpatanTanpaKaries || 0;
      }
      if (r.gigiSulung) {
        sumd += r.gigiSulung.karies || 0;
        sume += r.gigiSulung.dicabutKaries || 0;
        sumf += r.gigiSulung.tumpatanTanpaKaries || 0;
      }

      // Referral
      if (r.tindakLanjut?.perluDirujuk) {
        referredCount++;
        const destKey = r.tindakLanjut.dirujukKe === 'tidak_dirujuk' ? 'Lainnya' : r.tindakLanjut.dirujukKe.toUpperCase().replace('_', ' ');
        refDestinations[destKey] = (refDestinations[destKey] || 0) + 1;
      }

      // Diagnoses
      if (r.diagnosis) {
        const diagList = r.diagnosis.split(',').map(d => d.trim());
        diagList.forEach(d => {
          if (d) diagMap[d] = (diagMap[d] || 0) + 1;
        });
      }

      // Treatments
      if (r.tindakan) {
        const treatList = r.tindakan.split(',').map(t => t.trim());
        treatList.forEach(t => {
          if (t) treatMap[t] = (treatMap[t] || 0) + 1;
        });
      }

      // Examiner
      const ex = r.consent?.examinerName || r.createdBy || 'Pemeriksa Tidak Terdaftar';
      examinerMap[ex] = (examinerMap[ex] || 0) + 1;

      // Date Trend
      const dateStr = r.tanggalInput || 'Tidak Ada Tanggal';
      dateMap[dateStr] = (dateMap[dateStr] || 0) + 1;
    });

    const dateTrendsArr = Object.keys(dateMap)
      .sort()
      .map(d => ({ date: d, count: dateMap[d] }));

    return {
      total,
      gender: {
        male: maleCount,
        female: femaleCount,
        malePct: (maleCount / total) * 100,
        femalePct: (femaleCount / total) * 100
      },
      ageGroup: ageGroupCount,
      ohis: {
        mean: sumOhis / total,
        min: minOhis === Infinity ? 0 : minOhis,
        max: maxOhis === -Infinity ? 0 : maxOhis,
        baik: baikCount,
        sedang: sedangCount,
        buruk: burukCount,
        baikPct: (baikCount / total) * 100,
        sedangPct: (sedangCount / total) * 100,
        burukPct: (burukCount / total) * 100
      },
      indices: {
        meanDmft: sumDmft / total,
        meanDeft: sumDeft / total,
        meanD: sumD / total,
        meanM: sumM / total,
        meanF: sumF / total,
        meand: sumd / total,
        meane: sume / total,
        meanf: sumf / total,
      },
      referral: {
        totalReferred: referredCount,
        referredPct: (referredCount / total) * 100,
        destinations: refDestinations
      },
      diagnoses: diagMap,
      treatments: treatMap,
      examiners: examinerMap,
      dateTrends: dateTrendsArr,
    };
  }, [filteredData]);

  // Prepared Chart Data with Pink/Rose Accents
  const ohisCategoryData = [
    { name: 'Baik (0 - 1.2)', value: stats.ohis.baik, color: '#10b981' },
    { name: 'Sedang (1.3 - 3.0)', value: stats.ohis.sedang, color: '#f59e0b' },
    { name: 'Buruk (3.1 - 6.0)', value: stats.ohis.buruk, color: '#f43f5e' },
  ];

  const ageGroupChartData = [
    { name: 'Anak (5-10 th)', Jumlah: stats.ageGroup['5-10'] || 0 },
    { name: 'Remaja (10-18 th)', Jumlah: stats.ageGroup['10-18'] || 0 },
    { name: 'Produktif (18-60 th)', Jumlah: stats.ageGroup['18-60'] || 0 },
    { name: 'Lansia (60+ th)', Jumlah: stats.ageGroup['60+'] || 0 },
  ];

  const topDiagnosesData = Object.entries(stats.diagnoses)
    .map(([key, value]) => ({ name: key.length > 22 ? key.substring(0, 22) + '...' : key, fullName: key, Jumlah: Number(value) }))
    .sort((a, b) => b.Jumlah - a.Jumlah)
    .slice(0, 5);

  const topTreatmentsData = Object.entries(stats.treatments)
    .map(([key, value]) => ({ name: key.length > 22 ? key.substring(0, 22) + '...' : key, fullName: key, Jumlah: Number(value) }))
    .sort((a, b) => b.Jumlah - a.Jumlah)
    .slice(0, 5);

  // Concise Bullet Points Summary
  const bulletPointsSummary = useMemo(() => {
    if (stats.total === 0) return [];

    let ohisStatus = 'Sedang';
    if (stats.ohis.mean <= 1.2) ohisStatus = 'Baik';
    else if (stats.ohis.mean > 3.0) ohisStatus = 'Buruk';

    let dmftStatus = 'Sangat Rendah';
    if (stats.indices.meanDmft >= 1.2 && stats.indices.meanDmft < 2.7) dmftStatus = 'Rendah';
    else if (stats.indices.meanDmft >= 2.7 && stats.indices.meanDmft < 4.5) dmftStatus = 'Sedang';
    else if (stats.indices.meanDmft >= 4.5 && stats.indices.meanDmft < 6.6) dmftStatus = 'Tinggi';
    else if (stats.indices.meanDmft >= 6.6) dmftStatus = 'Sangat Tinggi';

    const topDiag = topDiagnosesData[0]?.fullName || 'Karies Dentin';
    const topTreat = topTreatmentsData[0]?.fullName || 'Penambalan / Scaling';

    return [
      {
        title: 'Kebersihan Mulut (OHI-S)',
        desc: `Rata-rata skor OHI-S populasi adalah ${stats.ohis.mean.toFixed(2)} (Kategori ${ohisStatus}). Distribusi: ${stats.ohis.baikPct.toFixed(1)}% Baik, ${stats.ohis.sedangPct.toFixed(1)}% Sedang, dan ${stats.ohis.burukPct.toFixed(1)}% Buruk.`
      },
      {
        title: 'Indeks Karies (DMF-T & def-t)',
        desc: `Indeks DMF-T (gigi tetap) rata-rata ${stats.indices.meanDmft.toFixed(2)} (Kategori ${dmftStatus}). Indeks def-t (gigi sulung) rata-rata ${stats.indices.meanDeft.toFixed(2)} per responden.`
      },
      {
        title: 'Diagnosis & Perawatan Utama',
        desc: `Kasus diagnosis paling mendominasi adalah "${topDiag}", dengan intervensi tindakan terbanyak berupa "${topTreat}".`
      },
      {
        title: 'Tindak Lanjut & Rujukan Faskes',
        desc: `Sebanyak ${stats.referral.totalReferred} responden (${stats.referral.referredPct.toFixed(1)}%) membutuhkan rujukan ke fasilitas kesehatan gigi lanjutan.`
      }
    ];
  }, [stats, topDiagnosesData, topTreatmentsData]);

  // Export Excel
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summaryRows = [
      ['LAPORAN ANALISIS STATISTIK KESEHATAN GIGI & MULUT'],
      ['Instansi / Sesi:', currentSessionName],
      ['Tanggal Pembuatan:', new Date().toLocaleDateString('id-ID')],
      ['Pembuat Laporan:', currentUser?.nama || 'Petugas Evaluasi DentaSync'],
      ['Total Responden:', stats.total],
      [],
      ['1. METRIK KEBERSIHAN MULUT (OHI-S)'],
      ['Parameter', 'Nilai'],
      ['Rata-Rata OHI-S', stats.ohis.mean.toFixed(2)],
      ['Minimum OHI-S', stats.ohis.min.toFixed(2)],
      ['Maksimum OHI-S', stats.ohis.max.toFixed(2)],
      ['Persentase Baik', `${stats.ohis.baikPct.toFixed(1)}% (${stats.ohis.baik} pasien)`],
      ['Persentase Sedang', `${stats.ohis.sedangPct.toFixed(1)}% (${stats.ohis.sedang} pasien)`],
      ['Persentase Buruk', `${stats.ohis.burukPct.toFixed(1)}% (${stats.ohis.buruk} pasien)`],
      [],
      ['2. INDEKS KARIES GIGI (DMF-T & def-t)'],
      ['Indeks DMF-T (Tetap)', stats.indices.meanDmft.toFixed(2)],
      ['Rata-Rata D (Karies)', stats.indices.meanD.toFixed(2)],
      ['Rata-Rata M (Dicabut)', stats.indices.meanM.toFixed(2)],
      ['Rata-Rata F (Ditumpat)', stats.indices.meanF.toFixed(2)],
      ['Indeks def-t (Sulung)', stats.indices.meanDeft.toFixed(2)],
      [],
      ['3. STATUS RUJUKAN PASIEN'],
      ['Total Perlu Rujukan', `${stats.referral.totalReferred} pasien (${stats.referral.referredPct.toFixed(1)}%)`]
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Statistik');

    const rawRows = filteredData.map((r, i) => ({
      'No': i + 1,
      'Nama Pasien': r.nama,
      'Tanggal Input': r.tanggalInput,
      'Jenis Kelamin': r.jenisKelamin,
      'Umur': r.umur,
      'OHI-S Score': r.ohis?.ohisScore?.toFixed(2) || '-',
      'Kategori OHI-S': r.ohis?.kategori || '-',
      'def-t': r.deft,
      'DMF-T': r.dmft,
      'Diagnosis Utama': r.diagnosis || '-',
      'Tindakan': r.tindakan || '-',
      'Perlu Rujukan': r.tindakLanjut?.perluDirujuk ? 'Ya' : 'Tidak',
      'Pemeriksa': r.consent?.examinerName || r.createdBy || '-'
    }));

    const wsRaw = XLSX.utils.json_to_sheet(rawRows);
    XLSX.utils.book_append_sheet(wb, wsRaw, 'Data Pasien');

    XLSX.writeFile(wb, `Laporan_Statistik_DentaSync_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  // Export PDF Report
  const handleExportPdf = () => {
    const doc = new jsPDF();
    const reportNo = `REP-STAT/${new Date().getFullYear()}/${Math.floor(1000 + Math.random() * 9000)}`;

    // Top Header Banner
    doc.setFillColor(225, 29, 72); // Rose primary
    doc.rect(0, 0, 210, 38, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('DENTASYNC PRO - LAPORAN ANALISIS STATISTIK', 14, 16);

    doc.setFontSize(9);
    doc.setFont('Helvetica', 'normal');
    doc.text(`Sesi: ${currentSessionName} | No. Laporan: ${reportNo}`, 14, 24);
    doc.text(`Tanggal: ${new Date().toLocaleDateString('id-ID')} | Dibuat Oleh: ${currentUser?.nama || 'Petugas Evaluasi'}`, 14, 30);

    let y = 48;

    // Helper section title
    const addSectionTitle = (title: string) => {
      doc.setFillColor(253, 242, 244);
      doc.rect(14, y - 4, 182, 7, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(190, 18, 60);
      doc.text(title, 16, y);
      y += 10;
    };

    // 1. Executive Summary Bullet Points
    addSectionTitle('I. RINGKASAN EKSEKUTIF KESEHATAN GIGI');
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(31, 41, 55);

    bulletPointsSummary.forEach((point) => {
      doc.setFont('Helvetica', 'bold');
      doc.text(`• ${point.title}:`, 16, y);
      doc.setFont('Helvetica', 'normal');
      const lines = doc.splitTextToSize(point.desc, 172);
      doc.text(lines, 20, y + 4);
      y += lines.length * 4 + 4;
    });

    y += 4;

    // 2. Metrics Table
    addSectionTitle('II. METRIK & INDIKATOR KUNCI');

    doc.setFillColor(159, 18, 57);
    doc.rect(14, y - 4, 182, 6, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text('Indikator', 16, y);
    doc.text('Hasil / Skor', 110, y);
    doc.text('Kategori Status', 150, y);

    y += 6;
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(31, 41, 55);

    const rows = [
      { name: 'Total Responden Teranalisis', val: `${stats.total} Pasien`, cat: 'Populasi Terfilter' },
      { name: 'Rata-Rata OHI-S (Kebersihan Mulut)', val: stats.ohis.mean.toFixed(2), cat: stats.ohis.mean <= 1.2 ? 'Baik' : stats.ohis.mean <= 3.0 ? 'Sedang' : 'Buruk' },
      { name: 'Indeks DMF-T (Gigi Tetap)', val: stats.indices.meanDmft.toFixed(2), cat: 'Rata-Rata per Pasien' },
      { name: 'Rata-Rata Gigi Berlubang (D)', val: stats.indices.meanD.toFixed(2), cat: 'Karies Aktif' },
      { name: 'Rata-Rata Gigi Dicabut (M)', val: stats.indices.meanM.toFixed(2), cat: 'Hilang Karies' },
      { name: 'Rata-Rata Gigi Ditumpat (F)', val: stats.indices.meanF.toFixed(2), cat: 'Telah Ditumpat' },
      { name: 'Indeks def-t (Gigi Sulung)', val: stats.indices.meanDeft.toFixed(2), cat: 'Kelompok Anak' },
      { name: 'Pasien Memerlukan Rujukan', val: `${stats.referral.totalReferred} Pasien (${stats.referral.referredPct.toFixed(1)}%)`, cat: 'Perlu Faskes Lanjutan' },
    ];

    rows.forEach((r, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(254, 242, 242);
        doc.rect(14, y - 4, 182, 5, 'F');
      }
      doc.text(r.name, 16, y);
      doc.text(r.val, 110, y);
      doc.text(r.cat, 150, y);
      y += 5;
    });

    y += 10;

    // 3. Approval / Signatures
    addSectionTitle('III. LEMBAR PENGESAHAN LAPORAN');
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Laporan ini diterbitkan secara resmi oleh sistem DentaSync Pro.', 16, y);
    y += 20;

    doc.text('Koordinator Pemeriksa / Terapis Gigi:', 20, y);
    doc.text('____________________________________', 20, y + 18);
    doc.text(`( ${currentUser?.nama || 'Petugas Evaluasi'} )`, 20, y + 23);

    doc.text('Mengetahui / Penanggung Jawab:', 125, y);
    doc.text('____________________________________', 125, y + 18);
    doc.text('( Kepala Faskes / Instansi )', 125, y + 23);

    doc.save(`Laporan_Statistik_DentaSync_${new Date().toISOString().slice(0,10)}.pdf`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-1 animate-fadeIn" id="statistik-view-root">
      
      {/* Header Banner - Pink Theme */}
      <div className="bg-gradient-to-r from-rose-600 via-pink-600 to-rose-700 text-white rounded-3xl p-6 sm:p-7 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-10">
          <TrendingUp className="w-80 h-80 text-rose-100" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-rose-50 text-xs font-semibold mb-2.5 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-pink-200" />
              <span>Ringkasan Evaluasi Realtime</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight font-display text-white">
              Analisis &amp; Statistik Kesehatan Gigi
            </h1>
            <p className="text-rose-100/90 text-xs sm:text-sm mt-1 max-w-xl font-medium">
              Dashboard indikator kesehatan gigi &amp; mulut untuk pemantauan cepat dan ekspor laporan resmi.
            </p>
          </div>

          {/* Action Header Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <button
              onClick={() => setShowPrintPreview(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-xl text-xs font-bold transition shadow-xs backdrop-blur-md cursor-pointer"
            >
              <Eye className="w-4 h-4 text-pink-200" />
              <span>Pratinjau Cetak</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-md hover:shadow-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel</span>
            </button>

            <button
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-md hover:shadow-lg cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-rose-400" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Controls Card */}
      <div className="premium-card p-5 shadow-xs border border-rose-100 dark:border-slate-800 rounded-2xl filter-container no-print">
        <div className="flex items-center justify-between mb-3.5 border-b border-rose-100 dark:border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-rose-600 dark:text-pink-400" />
            <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display">
              Filter Data Evaluasi
            </h3>
          </div>
          <button
            onClick={handleResetFilters}
            className="text-xs font-semibold text-rose-600 dark:text-pink-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Mulai Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full px-3 py-2 bg-rose-50/40 dark:bg-slate-800 border border-rose-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full px-3 py-2 bg-rose-50/40 dark:bg-slate-800 border border-rose-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Jenis Kelamin</label>
            <select
              value={genderFilter}
              onChange={e => setGenderFilter(e.target.value)}
              className="w-full px-3 py-2 bg-rose-50/40 dark:bg-slate-800 border border-rose-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              <option value="all">Semua Gender</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Kelompok Umur</label>
            <select
              value={ageGroupFilter}
              onChange={e => setAgeGroupFilter(e.target.value)}
              className="w-full px-3 py-2 bg-rose-50/40 dark:bg-slate-800 border border-rose-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              <option value="all">Semua Umur</option>
              <option value="5-10">Anak (5-10 th)</option>
              <option value="10-18">Remaja (10-18 th)</option>
              <option value="18-60">Produktif (18-60 th)</option>
              <option value="60+">Lansia (60+ th)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Pemeriksa / Surveyor</label>
            <select
              value={examinerFilter}
              onChange={e => setExaminerFilter(e.target.value)}
              className="w-full px-3 py-2 bg-rose-50/40 dark:bg-slate-800 border border-rose-200/80 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-white focus:ring-2 focus:ring-rose-500 cursor-pointer"
            >
              <option value="all">Semua Pemeriksa</option>
              {uniqueExaminers.map(ex => (
                <option key={ex} value={ex}>{ex}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Indicator Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-indicator-cards">
        {/* Card 1: Total Responden */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Responden</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-display mt-1">{stats.total} Pasien</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Sesuai filter terpilih</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-100/80 dark:bg-rose-950/40 text-rose-600 dark:text-pink-400 flex items-center justify-center font-bold border border-rose-200/60">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Rata-Rata OHI-S */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Rata-Rata OHI-S</p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white font-display">{stats.ohis.mean.toFixed(2)}</h3>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                stats.ohis.mean <= 1.2 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' :
                stats.ohis.mean <= 3.0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' :
                'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
              }`}>
                {stats.ohis.mean <= 1.2 ? 'Baik' : stats.ohis.mean <= 3.0 ? 'Sedang' : 'Buruk'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Rentang: {stats.ohis.min.toFixed(1)} - {stats.ohis.max.toFixed(1)}</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-pink-100/80 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400 flex items-center justify-center font-bold border border-pink-200/60">
            <Activity className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Rata-Rata DMF-T & def-t */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Rata-Rata DMF-T &amp; def-t</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-display mt-1">{stats.indices.meanDmft.toFixed(2)}</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">def-t (Gigi Sulung): {stats.indices.meanDeft.toFixed(2)}</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-100/80 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold border border-purple-200/60">
            <Stethoscope className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Pasien Dirujuk */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pasien Dirujuk</p>
            <h3 className="text-2xl font-black text-rose-600 dark:text-pink-400 font-display mt-1">{stats.referral.totalReferred} Pasien</h3>
            <p className="text-[11px] text-rose-600 dark:text-pink-400 font-semibold mt-0.5">{stats.referral.referredPct.toFixed(1)}% Dari Total</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-100/80 dark:bg-rose-950/40 text-rose-600 dark:text-pink-400 flex items-center justify-center font-bold border border-rose-200/60">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Concise Bullet Points Summary Box */}
      <div className="premium-card p-5 border border-rose-200/80 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 rounded-2xl">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4.5 h-4.5 text-rose-600 dark:text-pink-400" />
          <h3 className="text-xs font-bold text-rose-950 dark:text-pink-200 uppercase tracking-wider font-display">
            Catatan Ringkasan Laporan Kesehatan
          </h3>
        </div>

        {stats.total === 0 ? (
          <p className="text-xs text-slate-500">Belum ada data responden untuk ditampilkan.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
            {bulletPointsSummary.map((pt, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-3 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-rose-100/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-rose-600 dark:text-pink-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold text-slate-900 dark:text-white block mb-0.5">{pt.title}</span>
                  <span className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px] font-medium">{pt.desc}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Balanced 2-Column Grid Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* Chart 1: OHI-S Donut Chart */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Distribusi Kategori OHI-S (Kebersihan Mulut)
          </h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ohisCategoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                >
                  {ohisCategoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-center text-[11px]">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold">
              Baik: {stats.ohis.baik} ({stats.ohis.baikPct.toFixed(1)}%)
            </div>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold">
              Sedang: {stats.ohis.sedang} ({stats.ohis.sedangPct.toFixed(1)}%)
            </div>
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 font-bold">
              Buruk: {stats.ohis.buruk} ({stats.ohis.burukPct.toFixed(1)}%)
            </div>
          </div>
        </div>

        {/* Chart 2: Kelompok Umur Bar Chart */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Distribusi Populasi Berdasarkan Kelompok Umur
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageGroupChartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" stroke="#888888" fontSize={10} />
                <YAxis allowDecimals={false} stroke="#888888" fontSize={10} />
                <Tooltip />
                <Bar dataKey="Jumlah" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Top Diagnoses */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Diagnosis Kesehatan Gigi Terbanyak
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={topDiagnosesData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" allowDecimals={false} stroke="#888888" fontSize={10} />
                <YAxis dataKey="name" type="category" width={120} stroke="#888888" fontSize={10} />
                <Tooltip />
                <Bar dataKey="Jumlah" fill="#ec4899" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Top Treatments */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Tindakan &amp; Perawatan Diberikan
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={topTreatmentsData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" allowDecimals={false} stroke="#888888" fontSize={10} />
                <YAxis dataKey="name" type="category" width={120} stroke="#888888" fontSize={10} />
                <Tooltip />
                <Bar dataKey="Jumlah" fill="#f43f5e" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Detailed Tables 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Table 1: Indeks Karies Breakdown */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl overflow-hidden">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Rincian Komponen Karies (DMF-T &amp; def-t)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-rose-50/50 dark:bg-slate-800/60 text-slate-500 border-b border-rose-100 dark:border-slate-700 uppercase tracking-wider font-bold text-[10px]">
                  <th className="py-2.5 px-3">Komponen Indeks</th>
                  <th className="py-2.5 px-3 text-center">Gigi Tetap (DMF-T)</th>
                  <th className="py-2.5 px-3 text-center">Gigi Sulung (def-t)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                <tr>
                  <td className="py-2 px-3 font-semibold">Gigi Berlubang (D / d)</td>
                  <td className="py-2 px-3 text-center font-bold text-rose-600 dark:text-pink-400">{stats.indices.meanD.toFixed(2)}</td>
                  <td className="py-2 px-3 text-center font-bold text-rose-600 dark:text-pink-400">{stats.indices.meand.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">Gigi Dicabut (M / e)</td>
                  <td className="py-2 px-3 text-center font-bold text-amber-600 dark:text-amber-400">{stats.indices.meanM.toFixed(2)}</td>
                  <td className="py-2 px-3 text-center font-bold text-amber-600 dark:text-amber-400">{stats.indices.meane.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-semibold">Gigi Ditumpat (F / f)</td>
                  <td className="py-2 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400">{stats.indices.meanF.toFixed(2)}</td>
                  <td className="py-2 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400">{stats.indices.meanf.toFixed(2)}</td>
                </tr>
                <tr className="bg-rose-50/40 dark:bg-rose-950/20 font-bold">
                  <td className="py-2.5 px-3 text-rose-900 dark:text-pink-300">Indeks Kumulatif Rata-Rata</td>
                  <td className="py-2.5 px-3 text-center text-rose-700 dark:text-pink-400 text-sm">{stats.indices.meanDmft.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-center text-rose-700 dark:text-pink-400 text-sm">{stats.indices.meanDeft.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Surveyor Contributions */}
        <div className="premium-card p-5 border border-rose-100 dark:border-slate-800 rounded-2xl overflow-hidden">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Kontribusi Pemeriksa / Surveyor
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-rose-50/50 dark:bg-slate-800/60 text-slate-500 border-b border-rose-100 dark:border-slate-700 uppercase tracking-wider font-bold text-[10px]">
                  <th className="py-2.5 px-3">Nama Pemeriksa / Surveyor</th>
                  <th className="py-2.5 px-3 text-center">Responden</th>
                  <th className="py-2.5 px-3 text-center">Persentase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {Object.entries(stats.examiners).map(([ex, count]) => (
                  <tr key={ex}>
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{ex}</td>
                    <td className="py-2 px-3 text-center font-mono font-bold text-rose-600 dark:text-pink-400">{count}</td>
                    <td className="py-2 px-3 text-center font-mono text-slate-500">{(((count as number) / stats.total) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Print Preview Modal */}
      {showPrintPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print-modal-overlay">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-rose-100 dark:border-slate-800 p-6 sm:p-8 space-y-5 print-modal-box">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 no-print">
              <div className="flex items-center gap-2.5">
                <Printer className="w-5 h-5 text-rose-600 dark:text-pink-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
                  Pratinjau Cetak Laporan Analisis DentaSync
                </h2>
              </div>
              <button
                onClick={() => setShowPrintPreview(false)}
                className="p-1.5 rounded-full hover:bg-rose-50 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Content Sample */}
            <div className="border border-rose-200 dark:border-slate-700 rounded-2xl p-6 bg-slate-50/50 dark:bg-slate-800/30 space-y-5 text-xs text-slate-800 dark:text-slate-200 font-sans" id="printable-report">
              
              {/* Document Banner */}
              <div className="bg-rose-700 text-white p-4 rounded-xl flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black font-display uppercase tracking-wider">DENTASYNC PRO - LAPORAN STATISTIK</h3>
                  <p className="text-[11px] text-rose-100 mt-0.5">Sesi: {currentSessionName}</p>
                </div>
                <div className="text-right text-[10px] text-rose-100">
                  <p>Tanggal: {new Date().toLocaleDateString('id-ID')}</p>
                  <p>Status: Laporan Resmi</p>
                </div>
              </div>

              {/* Bullet Points */}
              <div>
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-rose-700 dark:text-pink-400 mb-2">I. Ringkasan Eksekutif</h4>
                <div className="space-y-2 bg-white dark:bg-slate-900 p-4 rounded-xl border border-rose-100 dark:border-slate-700">
                  {bulletPointsSummary.map((pt, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="font-bold text-rose-600">•</span>
                      <p><strong className="text-slate-900 dark:text-white">{pt.title}:</strong> {pt.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Metrics Grid */}
              <div>
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-rose-700 dark:text-pink-400 mb-2">II. Metrik Kunci</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Total Responden</p>
                    <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">{stats.total}</p>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Rata-Rata OHI-S</p>
                    <p className="text-base font-black text-rose-600 dark:text-pink-400 mt-0.5">{stats.ohis.mean.toFixed(2)}</p>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-bold uppercase">DMF-T (Tetap)</p>
                    <p className="text-base font-black text-purple-600 dark:text-purple-400 mt-0.5">{stats.indices.meanDmft.toFixed(2)}</p>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl">
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Pasien Rujukan</p>
                    <p className="text-base font-black text-rose-600 dark:text-pink-400 mt-0.5">{stats.referral.totalReferred}</p>
                  </div>
                </div>
              </div>

            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 no-print">
              <button
                onClick={() => setShowPrintPreview(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Sekarang (Print)</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
