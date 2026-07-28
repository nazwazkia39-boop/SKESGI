import React, { useState } from 'react';
import { 
  Award, 
  CheckCircle, 
  AlertTriangle, 
  Users, 
  ChevronRight, 
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  Search,
  RefreshCw,
  Sparkles,
  CalendarDays,
  Smile,
  HeartPulse,
  PlusCircle,
  UserCheck,
  Calendar,
  BookOpen,
  Briefcase
} from 'lucide-react';
import { RespondentData } from '../types';
import { calculateSurveyStats, formatPekerjaan, formatReferralTarget, formatSurveyorName } from '../lib/surveyEngine';
import { logActivity } from '../lib/auditService';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

interface DashboardProps {
  respondents: RespondentData[];
  onStartExamination?: () => void;
  onNavigate?: (menu: string, submenu: string) => void;
}

export default function Dashboard({ respondents, onStartExamination, onNavigate }: DashboardProps) {
  // Advanced Filter state
  const [umurFilter, setUmurFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [surveyorFilter, setSurveyorFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // 1. Apply filtering to respondents
  const filteredRespondents = respondents.filter((r) => {
    const matchSearch = r.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                        (r.pekerjaan || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (r.pendidikan || '').toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchUmur = umurFilter ? r.kelompokUmur === umurFilter : true;
    const matchGender = genderFilter ? r.jenisKelamin === genderFilter : true;
    const matchSurveyor = surveyorFilter ? r.createdBy === surveyorFilter : true;

    // Date range filter
    let matchDate = true;
    const itemDateStr = r.tanggalInput || (r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '');
    if (startDate && itemDateStr && itemDateStr < startDate) matchDate = false;
    if (endDate && itemDateStr && itemDateStr > endDate) matchDate = false;

    return matchSearch && matchUmur && matchGender && matchSurveyor && matchDate;
  });

  // Calculate statistics for filtered set
  const stats = calculateSurveyStats(filteredRespondents);

  // Extract list of unique surveyors
  const uniqueSurveyors = Array.from(new Set(respondents.map(r => r.createdBy).filter(Boolean)));

  const handleResetFilters = () => {
    setUmurFilter('');
    setGenderFilter('');
    setSurveyorFilter('');
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
  };

  // Export functions
  const handleExportExcel = async () => {
    try {
      const exportRows = filteredRespondents.map((r, i) => ({
        'No': i + 1,
        'Nama Responden': r.nama,
        'Tanggal Input': r.tanggalInput,
        'Jenis Kelamin': r.jenisKelamin,
        'Umur': r.umur,
        'Kelompok Umur': r.kelompokUmur,
        'Pendidikan': r.pendidikan,
        'Pekerjaan': r.pekerjaan,
        'def-t (Gigi Sulung)': r.deft,
        'DMF-T (Gigi Tetap)': r.dmft,
        'Gusi Berdarah': r.mukosa.gusiBerdarah ? 'Ya' : 'Tidak',
        'Lesi Mukosa Oral': r.mukosa.lesiMukosaOral ? 'Ya' : 'Tidak',
        'RTL Perlu Rujukan': r.tindakLanjut.perluDirujuk ? 'Ya' : 'Tidak',
        'Fasilitas Rujukan': formatReferralTarget(r.tindakLanjut.dirujukKe),
        'Surveyor': r.createdBy
      }));

      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data Responden');
      XLSX.writeFile(wb, `Laporan_Survei_DentaSync_${new Date().toISOString().slice(0, 10)}.xlsx`);

      await logActivity(null, 'ekspor_laporan', `Mengekspor laporan statistik (${filteredRespondents.length} responden) ke Excel`, 'berhasil');
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleExportPDF = async () => {
    try {
      const doc = new jsPDF();
      doc.setFillColor(37, 99, 235); // Blue primary color for PDF banner
      doc.rect(0, 0, 210, 40, 'F');

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(255, 255, 255);
      doc.text('LAPORAN SURVEI KESEHATAN GIGI & MULUT', 14, 18);
      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.text('Diterbitkan otomatis oleh sistem analisis data real-time DentaSync Pro', 14, 25);
      doc.text(`Waktu Unduh: ${new Date().toLocaleString('id-ID')} | Filter: Umur: ${umurFilter || 'Semua'}, Gender: ${genderFilter || 'Semua'}`, 14, 30);

      doc.setTextColor(30, 41, 59);
      doc.setFontSize(13);
      doc.setFont('Helvetica', 'bold');
      doc.text('RINGKASAN INDEKS STATISTIK KUNCI', 14, 52);

      doc.setFontSize(10);
      doc.setFont('Helvetica', 'normal');
      doc.text(`Total Responden Terdata: ${stats.totalRespondents} Orang`, 14, 60);
      doc.text(`Rata-Rata def-t (Gigi Sulung): ${stats.indexAvg.deft.toFixed(2)}`, 14, 65);
      doc.text(`Rata-Rata DMF-T (Gigi Tetap): ${stats.indexAvg.dmft.toFixed(2)}`, 14, 70);
      doc.text(`Tingkat BOP (Gusi Berdarah): ${((stats.mukosaPct.gusiBerdarah || 0) * 100).toFixed(1)}%`, 14, 75);
      doc.text(`Tingkat Rujukan Klinis: ${((stats.tindakLanjutPct.perluDirujuk || 0) * 100).toFixed(1)}%`, 14, 80);

      doc.setDrawColor(220);
      doc.line(14, 86, 196, 86);

      doc.setFont('Helvetica', 'bold');
      doc.text('DAFTAR INDIVIDUAL RESPONDEN (Halaman 1)', 14, 94);

      let y = 102;
      filteredRespondents.slice(0, 15).forEach((r, idx) => {
        doc.setFont('Helvetica', 'bold');
        doc.text(`${idx + 1}. ${r.nama} (${r.umur} Th | ${r.jenisKelamin})`, 14, y);
        doc.setFont('Helvetica', 'normal');
        doc.text(`def-t: ${r.deft} | DMF-T: ${r.dmft} | RTL: ${formatReferralTarget(r.tindakLanjut.dirujukKe)} | Surveyor: ${r.createdBy}`, 14, y + 4.5);
        doc.line(14, y + 7, 196, y + 7);
        y += 11;
      });

      doc.save(`Laporan_Statistik_Survei_${new Date().toISOString().slice(0, 10)}.pdf`);
      await logActivity(null, 'ekspor_laporan', `Mengekspor Laporan PDF Statistik (${filteredRespondents.length} responden)`, 'berhasil');
    } catch (err: any) {
      console.error(err);
    }
  };

  if (respondents.length === 0) {
    return (
      <div className="text-center py-20 bg-white dark:bg-slate-900 border border-rose-100 dark:border-slate-800 rounded-3xl max-w-2xl mx-auto p-10 shadow-lg animate-fadeIn" id="dashboard-empty-state">
        <div className="w-20 h-20 bg-rose-50 dark:bg-rose-950/40 text-rose-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-md border border-rose-100 dark:border-rose-900/30">
          <HeartPulse className="w-12 h-12 text-rose-600 dark:text-pink-400 animate-pulse" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Belum Ada Data Terkumpul</h3>
        <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-3 max-w-md mx-auto leading-relaxed font-semibold">
          Koleksi responden di database masih kosong. Silakan masuk ke tab <strong className="text-rose-600 dark:text-pink-400 font-extrabold">"Kuesioner Baru"</strong> untuk merekam data pertama Anda, atau buka tab <strong className="text-rose-600 dark:text-pink-400 font-extrabold">"Sesi &amp; Backup Cloud"</strong> untuk mengsinkronisasi data.
        </p>
      </div>
    );
  }

  // Helper for progress bar
  const ProgressBar = ({ label, count, pct, colorClass = 'bg-rose-500' }: { label: string, count: number, pct: number, colorClass?: string, key?: string }) => (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[11px] sm:text-xs font-bold">
        <span className="text-slate-600 dark:text-slate-400 truncate max-w-[180px]">{label}</span>
        <span className="text-slate-900 dark:text-slate-200 font-mono font-black">{count} <span className="text-[10px] font-semibold text-slate-400">org</span> ({pct.toFixed(1)}%)</span>
      </div>
      <div className="w-full bg-rose-50/80 dark:bg-slate-800/80 h-2.5 rounded-full overflow-hidden border border-rose-100/50">
        <div style={{ width: `${pct}%` }} className={`${colorClass} h-full rounded-full transition-all duration-500`} />
      </div>
    </div>
  );

  // WHO Severity class finder for DMF-T
  const getSeverity = (index: number) => {
    if (index === 0) return { label: 'Bebas Karies', color: 'bg-emerald-50 text-emerald-700 border-emerald-150 dark:bg-emerald-950/20 dark:text-emerald-400', desc: 'Sangat baik, tidak ada pengalaman karies.' };
    if (index < 1.2) return { label: 'Sangat Rendah', color: 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/15 dark:text-emerald-400', desc: 'Tingkat karies sangat rendah menurut standar WHO.' };
    if (index < 2.7) return { label: 'Rendah', color: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-450', desc: 'Tingkat karies terkendali, pertahankan kebersihan mulut.' };
    if (index < 4.5) return { label: 'Sedang', color: 'bg-orange-50 text-orange-700 border-orange-100 dark:bg-orange-950/20 dark:text-orange-400', desc: 'Karies sedang, perlu peningkatan tindakan tumpat/segel.' };
    return { label: 'Tinggi / Sangat Tinggi', color: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400', desc: 'Indeks tinggi, memerlukan tindakan preventif dan kuratif masif.' };
  };

  const dmftSeverity = getSeverity(stats.indexAvg.dmft);
  const deftSeverity = getSeverity(stats.indexAvg.deft);

  // Sort breakdowns for clean rendering
  const sortedEdu = Object.entries(stats.pendidikanBreakdown)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  
  const sortedJob = Object.entries(stats.pekerjaanBreakdown)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6 animate-fadeIn" id="dashboard-root">
      
      {/* Action Cards (Action-Oriented Dashboard Header) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="dashboard-action-cards">
        {/* Card 1: Mulai Pemeriksaan Baru */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-teal-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between transition-all hover:border-teal-300">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-300 rounded-xl flex items-center justify-center border border-teal-100 dark:border-teal-900/40">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Mulai Pemeriksaan Baru
                </h3>
                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
                  Odontogram, OHI-S &amp; Diagnosis
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              if (onStartExamination) onStartExamination();
              else if (onNavigate) onNavigate('survei_pemeriksaan', 'input_survei');
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition duration-150 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Mulai Pemeriksaan Baru</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Card 2: Cari Data Pasien */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between transition-all hover:border-slate-300">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-700">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Cari Data Pasien
                </h3>
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Cari Nama / Status Pemeriksaan
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Ketik nama pasien..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-teal-500 font-semibold"
              />
            </div>
            <button
              onClick={() => {
                if (onNavigate) onNavigate('data_pasien', 'daftar_responden');
              }}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-xl transition duration-150 cursor-pointer shrink-0 border border-slate-200 dark:border-slate-700"
            >
              Lihat Semua
            </button>
          </div>
        </div>
      </div>

      {/* 1. Filtering Header Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 rounded-xl flex items-center justify-center border border-teal-100 dark:border-teal-900/30">
              <FileBarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">Dashboard Analisis Survei Pasien</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Ringkasan hasil survei dan indikator kesehatan gigi.</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end lg:self-auto">
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition duration-150 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel</span>
            </button>

            <button
              onClick={handleExportPDF}
              className="flex items-center gap-2 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs transition duration-150 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Ekspor PDF</span>
            </button>
          </div>
        </div>

        {/* Filters Panel Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama responden..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500 transition"
            />
          </div>

          <div className="relative">
            <CalendarDays className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <select
              value={umurFilter}
              onChange={(e) => setUmurFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-teal-500 transition font-semibold"
            >
              <option value="">Semua Kelompok Umur</option>
              <option value="5-10">Anak-Anak (5-10 th)</option>
              <option value="10-18">Remaja (10-18 th)</option>
              <option value="18-60">Produktif (18-60 th)</option>
              <option value="60+">Lansia (60+ th)</option>
            </select>
          </div>

          <div className="relative">
            <Users className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-teal-500 transition font-semibold"
            >
              <option value="">Semua Gender</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>

          <div className="relative">
            <Smile className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <select
              value={surveyorFilter}
              onChange={(e) => setSurveyorFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-teal-500 transition font-semibold"
            >
              <option value="">Semua Surveyor</option>
              {uniqueSurveyors.map((s, i) => (
                <option key={i} value={s}>{formatSurveyorName(s)}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleResetFilters}
            className="flex items-center justify-center gap-2 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Reset Filter</span>
          </button>

          {/* Date Range Control Bar */}
          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-5 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 shrink-0 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Rentang Tanggal Pemeriksaan:
            </span>
            <input 
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-mono focus:outline-none"
            />
            <span className="text-slate-400 font-bold">s/d</span>
            <input 
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-mono focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2. KPI Cards Grid with soft shadows and generous padding */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5" id="kpi-cards-grid">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Responden Aktif</span>
            <span className="p-2.5 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 rounded-xl border border-teal-100 dark:border-teal-900/30"><Users className="w-4.5 h-4.5" /></span>
          </div>
          <div className="flex items-baseline gap-2 pt-1">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{stats.totalRespondents}</span>
            <span className="text-xs font-bold text-slate-400">Orang</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Rata-Rata def-t</span>
            <span className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-100 dark:border-emerald-900/30"><Smile className="w-4.5 h-4.5" /></span>
          </div>
          <div className="flex flex-col gap-1 pt-1">
            <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">{stats.indexAvg.deft.toFixed(2)}</span>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold font-mono tracking-wide">d:{stats.indexAvg.d.toFixed(1)} | e:{stats.indexAvg.e.toFixed(1)} | f:{stats.indexAvg.f.toFixed(1)}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Rata-Rata DMF-T</span>
            <span className="p-2.5 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 rounded-xl border border-teal-100 dark:border-teal-900/30"><Award className="w-4.5 h-4.5" /></span>
          </div>
          <div className="flex flex-col gap-1 pt-1">
            <span className="text-3xl font-extrabold text-teal-600 dark:text-teal-300 font-mono tracking-tight">{stats.indexAvg.dmft.toFixed(2)}</span>
            <span className="text-[10px] text-teal-600 dark:text-teal-300 font-bold font-mono tracking-wide">D:{stats.indexAvg.D.toFixed(1)} | M:{stats.indexAvg.M.toFixed(1)} | F:{stats.indexAvg.F.toFixed(1)}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Tingkat Rujukan</span>
            <span className="p-2.5 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-300 rounded-xl border border-teal-100 dark:border-teal-900/30"><AlertTriangle className="w-4.5 h-4.5" /></span>
          </div>
          <div className="flex items-baseline gap-2 pt-1">
            <span className="text-3xl font-extrabold text-teal-600 dark:text-teal-300 font-mono tracking-tight">{((stats.tindakLanjutPct.perluDirujuk || 0) * 100).toFixed(1)}%</span>
            <span className="text-xs font-bold text-slate-400">Pasien</span>
          </div>
        </div>
      </div>

      {/* 3. Main Analysis Tabular Block */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gigi Sulung & Tetap comparative table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-xs space-y-4 lg:col-span-2 border border-slate-200 dark:border-slate-800" id="teeth-state-table-container">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display">I. Temuan Klinis Gigi &amp; Mulut Komprehensif</h3>
            <span className="text-[9px] bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300 px-2.5 py-1 rounded-full uppercase tracking-wider font-black border border-teal-100 dark:border-teal-900/30">Indeks Komparatif</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800/40">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 border-b border-slate-150 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Kategori Keadaan Gigi</th>
                  <th className="py-3.5 px-4 text-right">Rata-Rata Gigi Sulung (def-t)</th>
                  <th className="py-3.5 px-4 text-right">Rata-Rata Gigi Tetap (DMF-T)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-600 dark:text-slate-300">
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Gigi Sehat Bebas Karies</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-800 dark:text-slate-100 font-extrabold">{stats.gigiSulungAvg.sehat.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-800 dark:text-slate-100 font-extrabold">{stats.gigiTetapAvg.sehat.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Gigi Berlubang / Karies Aktif (d / D)</td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 dark:text-rose-400 font-extrabold">{stats.gigiSulungAvg.karies.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 dark:text-rose-400 font-extrabold">{stats.gigiTetapAvg.karies.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Gigi Dicabut Karena Karies (e / M)</td>
                  <td className="py-3.5 px-4 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">{stats.gigiSulungAvg.dicabutKaries.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">{stats.gigiTetapAvg.dicabutKaries.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Tumpatan Dengan Karies Baru</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500 dark:text-slate-450">{stats.gigiSulungAvg.tumpatanKaries.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-500 dark:text-slate-450">{stats.gigiTetapAvg.tumpatanKaries.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Tumpatan Tanpa Karies (f / F)</td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 dark:text-pink-400 font-bold">{stats.gigiSulungAvg.tumpatanTanpaKaries.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 dark:text-pink-400 font-bold">{stats.gigiTetapAvg.tumpatanTanpaKaries.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Gigi Dicabut Sebab Lain</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiSulungAvg.dicabutSebabLain.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiTetapAvg.dicabutSebabLain.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Fissure Sealant (Segel Celah)</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiSulungAvg.fissureSealant.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiTetapAvg.fissureSealant.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/20 hover:bg-rose-50/10 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">Protesa Cekat / Implan Gigi</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiSulungAvg.protesaCekat.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">{stats.gigiTetapAvg.protesaCekat.toFixed(2)}</td>
                </tr>
                <tr className="bg-rose-50/30 dark:bg-slate-800/60 font-bold border-t border-rose-200 dark:border-rose-900/60">
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">Indeks Karies Gabungan (def-t / DMF-T)</td>
                  <td className="py-3.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">{stats.indexAvg.deft.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-rose-600 dark:text-pink-400 font-extrabold text-sm">{stats.indexAvg.dmft.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Interpretasi Klinis Box */}
        <div className="premium-card rounded-2xl p-6 shadow-xs flex flex-col justify-between border border-slate-200 dark:border-slate-800" id="clinical-interpretation-card">
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-850 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 uppercase tracking-wider font-display">II. Klasifikasi Keparahan WHO</h3>
            
            {/* DMF-T Level */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Gigi Tetap (DMF-T)</span>
              <div className={`p-3 rounded-xl border font-bold text-xs flex justify-between items-center shadow-xs ${dmftSeverity.color}`}>
                <span>DMF-T: {stats.indexAvg.dmft.toFixed(2)}</span>
                <span className="uppercase text-[9px] font-black tracking-widest px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 shadow-3xs border">{dmftSeverity.label}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">{dmftSeverity.desc}</p>
            </div>

            {/* def-t Level */}
            <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Gigi Sulung (def-t)</span>
              <div className={`p-3 rounded-xl border font-bold text-xs flex justify-between items-center shadow-xs ${deftSeverity.color}`}>
                <span>def-t: {stats.indexAvg.deft.toFixed(2)}</span>
                <span className="uppercase text-[9px] font-black tracking-widest px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 shadow-3xs border">{deftSeverity.label}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">{deftSeverity.desc}</p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-150 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-2.5 shadow-3xs mt-4">
            <strong className="text-slate-800 dark:text-white font-bold block uppercase tracking-wide text-[10px]">Indeks Kesehatan Gusi &amp; Mukosa</strong>
            <div className="flex justify-between items-center font-bold">
              <span>Gusi Berdarah (BOP)</span>
              <span className="font-mono text-rose-600 dark:text-rose-400 font-black bg-rose-50 dark:bg-rose-950/20 px-2.5 py-0.5 rounded-full border border-rose-100 dark:border-rose-900/40">{((stats.mukosaPct.gusiBerdarah || 0) * 100).toFixed(1)}%</span>
            </div>
            <div className="flex justify-between items-center font-bold">
              <span>Lesi Mukosa Oral</span>
              <span className="font-mono text-amber-600 dark:text-amber-400 font-black bg-amber-50 dark:bg-amber-950/20 px-2.5 py-0.5 rounded-full border border-amber-100 dark:border-amber-900/40">{((stats.mukosaPct.lesiMukosaOral || 0) * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Demographics Visualization (Custom SVG Charts) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Gender Breakdown (Donut SVG Chart) */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-xs space-y-4 border border-slate-200 dark:border-slate-800" id="gender-chart-container">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 font-display">
            <span className="w-1.5 h-3.5 bg-teal-600 rounded-full" /> Karakteristik Jenis Kelamin
          </h4>
          
          <div className="flex items-center justify-around py-2">
            {/* Custom SVG Donut using Teal and Emerald */}
            <div className="relative w-28 h-28 shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.915" fill="none" stroke="#e2e8f0" strokeWidth="4.5" className="dark:stroke-slate-800" />
                {stats.genderFilledCount > 0 && (
                  <>
                    {/* Laki-laki segment in Teal */}
                    <circle
                      cx="18" cy="18" r="15.915" fill="none"
                      stroke="#0d9488" strokeWidth="4.5"
                      strokeDasharray={`${(stats.genderBreakdown['Laki-laki'] / stats.genderFilledCount) * 100} ${100 - ((stats.genderBreakdown['Laki-laki'] / stats.genderFilledCount) * 100)}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                    {/* Perempuan segment in Emerald */}
                    <circle
                      cx="18" cy="18" r="15.915" fill="none"
                      stroke="#10b981" strokeWidth="4.5"
                      strokeDasharray={`${(stats.genderBreakdown['Perempuan'] / stats.genderFilledCount) * 100} ${100 - ((stats.genderBreakdown['Perempuan'] / stats.genderFilledCount) * 100)}`}
                      strokeDashoffset={`${-((stats.genderBreakdown['Laki-laki'] / stats.genderFilledCount) * 100)}`}
                      strokeLinecap="round"
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Total</span>
                <span className="text-base font-extrabold text-slate-800 dark:text-white font-mono">{stats.genderFilledCount}</span>
              </div>
            </div>

            <div className="space-y-3 pl-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-teal-600 rounded-full shrink-0" />
                <div className="text-[11px] sm:text-xs font-bold">
                  <span className="text-slate-400 block font-semibold">Laki-laki</span>
                  <strong className="text-slate-700 dark:text-slate-200 font-extrabold font-mono">{stats.genderBreakdown['Laki-laki']} org ({stats.genderFilledCount ? ((stats.genderBreakdown['Laki-laki'] / stats.genderFilledCount) * 100).toFixed(0) : 0}%)</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-emerald-500 rounded-full shrink-0" />
                <div className="text-[11px] sm:text-xs font-bold">
                  <span className="text-slate-400 block font-semibold">Perempuan</span>
                  <strong className="text-slate-700 dark:text-slate-200 font-extrabold font-mono">{stats.genderBreakdown['Perempuan']} org ({stats.genderFilledCount ? ((stats.genderBreakdown['Perempuan'] / stats.genderFilledCount) * 100).toFixed(0) : 0}%)</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Age Group Breakdown */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-xs space-y-4 border border-slate-200 dark:border-slate-800" id="age-chart-container">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 font-display">
            <span className="w-1.5 h-3.5 bg-teal-600 rounded-full" /> Distribusi Kelompok Umur
          </h4>

          <div className="space-y-3.5 py-1">
            <ProgressBar
              label="5-10 tahun (anak-anak)"
              count={stats.ageGroupBreakdown['5-10']}
              pct={stats.ageGroupFilledCount ? (stats.ageGroupBreakdown['5-10'] / stats.ageGroupFilledCount) * 100 : 0}
              colorClass="bg-teal-500"
            />
            <ProgressBar
              label="10-18 tahun (remaja)"
              count={stats.ageGroupBreakdown['10-18']}
              pct={stats.ageGroupFilledCount ? (stats.ageGroupBreakdown['10-18'] / stats.ageGroupFilledCount) * 100 : 0}
              colorClass="bg-teal-600"
            />
            <ProgressBar
              label="18-60 tahun (produktif)"
              count={stats.ageGroupBreakdown['18-60']}
              pct={stats.ageGroupFilledCount ? (stats.ageGroupBreakdown['18-60'] / stats.ageGroupFilledCount) * 100 : 0}
              colorClass="bg-emerald-500"
            />
            <ProgressBar
              label="60 tahun ke atas (lansia)"
              count={stats.ageGroupBreakdown['60+']}
              pct={stats.ageGroupFilledCount ? (stats.ageGroupBreakdown['60+'] / stats.ageGroupFilledCount) * 100 : 0}
              colorClass="bg-teal-700"
            />
          </div>
        </div>

        {/* RTL & Referral Distribution */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-xs space-y-4 border border-slate-200 dark:border-slate-800" id="rtl-chart-container">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 font-display">
            <span className="w-1.5 h-3.5 bg-teal-600 rounded-full" /> Rencana Tindak Lanjut (RTL)
          </h4>

          <div className="space-y-3 text-xs font-bold text-slate-600 dark:text-slate-300">
            <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Perawatan Segera</span>
              <strong className="font-mono text-teal-600 dark:text-teal-400 font-black">{((stats.tindakLanjutPct.perluPerawatanSegera || 0) * 100).toFixed(1)}%</strong>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Perawatan Tidak Segera</span>
              <strong className="font-mono text-amber-600 dark:text-amber-400 font-black">{((stats.tindakLanjutPct.perluPerawatanTidakSegera || 0) * 100).toFixed(1)}%</strong>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Membutuhkan Rujukan</span>
              <strong className="font-mono text-emerald-600 dark:text-emerald-400 font-black">{((stats.tindakLanjutPct.perluDirujuk || 0) * 100).toFixed(1)}%</strong>
            </div>

            {stats.tindakLanjutPct.perluDirujuk > 0 && (
              <div className="mt-3 space-y-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-150 dark:border-slate-800 shadow-3xs text-[11px]">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Tujuan Rujukan Klinis</span>
                {stats.tindakLanjutPct.dirujukKePuskesmas > 0 && (
                  <div className="flex justify-between font-semibold text-slate-500">
                    <span>Puskesmas</span>
                    <strong className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">{((stats.tindakLanjutPct.dirujukKePuskesmas || 0) * 100).toFixed(1)}%</strong>
                  </div>
                )}
                {stats.tindakLanjutPct.dirujukKeRSUmum > 0 && (
                  <div className="flex justify-between font-semibold text-slate-500">
                    <span>RS Umum</span>
                    <strong className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">{((stats.tindakLanjutPct.dirujukKeRSUmum || 0) * 100).toFixed(1)}%</strong>
                  </div>
                )}
                {stats.tindakLanjutPct.dirujukKeRSGM > 0 && (
                  <div className="flex justify-between font-semibold text-slate-500">
                    <span>RSGM (RS Gigi &amp; Mulut)</span>
                    <strong className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">{((stats.tindakLanjutPct.dirujukKeRSGM || 0) * 100).toFixed(1)}%</strong>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Demographics Breakdown lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Pendidikan List */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-xs space-y-4 border border-slate-200 dark:border-slate-800" id="education-chart-container">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 font-display">
            <BookOpen className="w-4 h-4 text-teal-600" /> Pendidikan Terakhir / Orang Tua
          </h4>
          <div className="space-y-3.5">
            {sortedEdu.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 font-bold">Data pendidikan tidak tersedia</p>
            ) : (
              sortedEdu.map(([eduName, count]) => (
                <ProgressBar
                  key={eduName}
                  label={eduName}
                  count={count}
                  pct={stats.pendidikanFilledCount ? (count / stats.pendidikanFilledCount) * 100 : 0}
                  colorClass="bg-teal-600"
                />
              ))
            )}
          </div>
        </div>

        {/* Pekerjaan List */}
        <div className="premium-card rounded-2xl p-6 shadow-xs space-y-4 border border-slate-200 dark:border-slate-800" id="occupation-chart-container">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-1.5 font-display">
            <Briefcase className="w-4 h-4 text-emerald-600" /> Pekerjaan / Orang Tua
          </h4>
          <div className="space-y-3.5">
            {sortedJob.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 font-bold">Data pekerjaan tidak tersedia</p>
            ) : (
              sortedJob.map(([jobName, count]) => (
                <ProgressBar
                  key={jobName}
                  label={formatPekerjaan(jobName)}
                  count={count}
                  pct={stats.pekerjaanFilledCount ? (count / stats.pekerjaanFilledCount) * 100 : 0}
                  colorClass="bg-emerald-500"
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
