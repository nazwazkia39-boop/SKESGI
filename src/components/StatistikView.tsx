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
import { calculateSurveyStats, exportToPdf, formatReferralTarget, formatSurveyorName, getInstansiConfig } from '../lib/surveyEngine';

interface StatistikViewProps {
  respondents: RespondentData[];
  currentUser: UserProfile | null;
  currentSessionName: string;
}

function RenderFormalReport({
  s,
  currentSessionName,
  currentUser,
  onExportPdf,
}: {
  s: ReturnType<typeof calculateSurveyStats>;
  currentSessionName: string;
  currentUser: UserProfile | null;
  onExportPdf?: () => void;
}) {
  const instansi = getInstansiConfig();
  const total = s.totalRespondents || 1;

  let deftCat = 'Sangat Rendah (< 1.2)';
  if (s.indexAvg.deft >= 1.2 && s.indexAvg.deft < 2.7) deftCat = 'Rendah (1.2 - 2.6)';
  else if (s.indexAvg.deft >= 2.7 && s.indexAvg.deft < 4.5) deftCat = 'Sedang (2.7 - 4.4)';
  else if (s.indexAvg.deft >= 4.5 && s.indexAvg.deft < 6.6) deftCat = 'Tinggi (4.5 - 6.5)';
  else if (s.indexAvg.deft >= 6.6) deftCat = 'Sangat Tinggi (≥ 6.6)';

  let dmftCat = 'Sangat Rendah (< 1.2)';
  if (s.indexAvg.dmft >= 1.2 && s.indexAvg.dmft < 2.7) dmftCat = 'Rendah (1.2 - 2.6)';
  else if (s.indexAvg.dmft >= 2.7 && s.indexAvg.dmft < 4.5) dmftCat = 'Sedang (2.7 - 4.4)';
  else if (s.indexAvg.dmft >= 4.5 && s.indexAvg.dmft < 6.6) dmftCat = 'Tinggi (4.5 - 6.5)';
  else if (s.indexAvg.dmft >= 6.6) dmftCat = 'Sangat Tinggi (≥ 6.6)';

  const topEdu = Object.entries(s.pendidikanBreakdown)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  const topPek = Object.entries(s.pekerjaanBreakdown)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs p-6 sm:p-8 space-y-6 text-slate-800 dark:text-slate-100 font-sans">
      <div className="bg-slate-900 text-white rounded-2xl p-5 border-l-4 border-teal-600 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-black tracking-wide uppercase font-display text-white">
            LAPORAN HASIL SURVEY KESEHATAN GIGI DAN MULUT
          </h2>
          <p className="text-xs text-teal-300 font-semibold mt-1">
            Sesi Survey: <span className="text-white font-extrabold">{currentSessionName}</span>
          </p>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Tanggal Ekspor: {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} | Total Responden: <strong className="text-white">{s.totalRespondents} Orang</strong>
          </p>
        </div>
        {onExportPdf && (
          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              onClick={onExportPdf}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <FileDown className="w-4 h-4" />
              <span>Cetak PDF Resmi</span>
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-teal-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          I. KARAKTERISTIK DEMOGRAFI RESPONDEN
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-slate-50/50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/70 dark:border-slate-700/50 text-xs">
          <div>
            <h4 className="font-extrabold text-slate-900 dark:text-white mb-1.5 border-b pb-1 border-slate-200 dark:border-slate-700">Kelompok Umur</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              <li>Anak (5-10th): <strong className="text-slate-900 dark:text-white">{s.ageGroupBreakdown['5-10']} ({((s.ageGroupBreakdown['5-10'] / total) * 100).toFixed(1)}%)</strong></li>
              <li>Remaja (10-18th): <strong className="text-slate-900 dark:text-white">{s.ageGroupBreakdown['10-18']} ({((s.ageGroupBreakdown['10-18'] / total) * 100).toFixed(1)}%)</strong></li>
              <li>Produktif (18-60th): <strong className="text-slate-900 dark:text-white">{s.ageGroupBreakdown['18-60']} ({((s.ageGroupBreakdown['18-60'] / total) * 100).toFixed(1)}%)</strong></li>
              <li>Lansia (60th+): <strong className="text-slate-900 dark:text-white">{s.ageGroupBreakdown['60+']} ({((s.ageGroupBreakdown['60+'] / total) * 100).toFixed(1)}%)</strong></li>
            </ul>
          </div>

          <div>
            <h4 className="font-extrabold text-slate-900 dark:text-white mb-1.5 border-b pb-1 border-slate-200 dark:border-slate-700">Jenis Kelamin</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              <li>Laki-laki: <strong className="text-slate-900 dark:text-white">{s.genderBreakdown['Laki-laki']} ({((s.genderBreakdown['Laki-laki'] / total) * 100).toFixed(1)}%)</strong></li>
              <li>Perempuan: <strong className="text-slate-900 dark:text-white">{s.genderBreakdown['Perempuan']} ({((s.genderBreakdown['Perempuan'] / total) * 100).toFixed(1)}%)</strong></li>
            </ul>
          </div>

          <div>
            <h4 className="font-extrabold text-slate-900 dark:text-white mb-1.5 border-b pb-1 border-slate-200 dark:border-slate-700">Pendidikan Terakhir</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              {topEdu.length === 0 ? <li className="italic text-slate-400">Tidak ada data</li> : topEdu.slice(0, 4).map(([k, v], idx) => (
                <li key={k}>{idx + 1}. {k}: <strong className="text-slate-900 dark:text-white">{v} ({((v / total) * 100).toFixed(1)}%)</strong></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-extrabold text-slate-900 dark:text-white mb-1.5 border-b pb-1 border-slate-200 dark:border-slate-700">Pekerjaan (Top)</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              {topPek.length === 0 ? <li className="italic text-slate-400">Tidak ada data</li> : topPek.slice(0, 4).map(([k, v], idx) => (
                <li key={k}>{idx + 1}. {k}: <strong className="text-slate-900 dark:text-white">{v} ({((v / total) * 100).toFixed(1)}%)</strong></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-rose-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          II. ANALISIS KEADAAN GIGI (RATA-RATA PER RESPONDEN)
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-extrabold text-xs">
                <th className="p-3 border-b border-slate-800">Parameter Keadaan Gigi</th>
                <th className="p-3 border-b border-slate-800 text-right">Gigi Sulung (d/e/f)</th>
                <th className="p-3 border-b border-slate-800 text-right">Gigi Tetap (D/M/F)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700 font-medium">
              {[
                { label: 'Sehat', sulung: s.gigiSulungAvg.sehat, tetap: s.gigiTetapAvg.sehat },
                { label: 'Gigi Berlubang / Karies (d / D)', sulung: s.gigiSulungAvg.karies, tetap: s.gigiTetapAvg.karies },
                { label: 'Gigi Dicabut karena karies (e / M)', sulung: s.gigiSulungAvg.dicabutKaries, tetap: s.gigiTetapAvg.dicabutKaries },
                { label: 'Tumpatan dengan karies', sulung: s.gigiSulungAvg.tumpatanKaries, tetap: s.gigiTetapAvg.tumpatanKaries },
                { label: 'Tumpatan tanpa karies (f / F)', sulung: s.gigiSulungAvg.tumpatanTanpaKaries, tetap: s.gigiTetapAvg.tumpatanTanpaKaries },
                { label: 'Fissure Sealant', sulung: s.gigiSulungAvg.fissureSealant, tetap: s.gigiTetapAvg.fissureSealant },
                { label: 'Protesa Cekat / Implan', sulung: s.gigiSulungAvg.protesaCekat, tetap: s.gigiTetapAvg.protesaCekat },
                { label: 'Gigi Tidak Tumbuh', sulung: s.gigiSulungAvg.tidakTumbuh, tetap: s.gigiTetapAvg.tidakTumbuh },
              ].map((row, idx) => (
                <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-800/50' : ''}>
                  <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">{row.label}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">{row.sulung.toFixed(2)}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">{row.tetap.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-rose-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          III. INDEKS PENGALAMAN KARIES (STANDAR WHO)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1">
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">Indeks def-t (Gigi Sulung)</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-mono">{s.indexAvg.deft.toFixed(2)}</h3>
            <p className="text-xs text-slate-500 font-mono">
              d = {s.indexAvg.d.toFixed(2)} | e = {s.indexAvg.e.toFixed(2)} | f = {s.indexAvg.f.toFixed(2)}
            </p>
            <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200 pt-1">
              Kategori: <span className="text-rose-600 dark:text-rose-400">{deftCat}</span>
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1">
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">Indeks DMF-T (Gigi Tetap)</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-mono">{s.indexAvg.dmft.toFixed(2)}</h3>
            <p className="text-xs text-slate-500 font-mono">
              D = {s.indexAvg.D.toFixed(2)} | M = {s.indexAvg.M.toFixed(2)} | F = {s.indexAvg.F.toFixed(2)}
            </p>
            <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200 pt-1">
              Kategori: <span className="text-rose-600 dark:text-rose-400">{dmftCat}</span>
            </p>
          </div>
        </div>

        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-3.5 rounded-2xl text-xs font-semibold text-rose-900 dark:text-rose-200">
          <strong>Prevalensi Karies Populasional:</strong> Karies Aktif (d+D &gt; 0): <strong className="text-rose-700 dark:text-rose-300">{s.prevalence.hasCariesCount} orang ({(s.prevalence.hasCariesPct * 100).toFixed(1)}%)</strong> | Bebas Karies (Caries Free): <strong className="text-emerald-700 dark:text-emerald-300">{s.prevalence.cariesFreeCount} orang ({(s.prevalence.cariesFreePct * 100).toFixed(1)}%)</strong>
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-rose-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          IV. MUKOSA ORAL, GUSI &amp; INDEKS KEBERSIHAN MULUT (OHI-S)
        </div>
        <div className="bg-slate-50/50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/50 space-y-2 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            <div>
              <span className="font-extrabold text-slate-900 dark:text-white">Rata-Rata Indeks Kebersihan Mulut (OHI-S): </span>
              <span className="text-base font-black font-mono text-rose-600 dark:text-rose-400">{s.ohisStats.meanOhis.toFixed(2)}</span>
            </div>
            <div className="text-slate-500 font-mono text-[11px]">
              (Debris Index / DI-S = {s.ohisStats.meanDis.toFixed(2)} | Calculus Index / CI-S = {s.ohisStats.meanCis.toFixed(2)})
            </div>
          </div>
          <div className="text-slate-700 dark:text-slate-300 space-y-1">
            <p><strong>Distribusi Kebersihan Mulut:</strong></p>
            <div className="flex flex-wrap gap-4 pt-1">
              <span>• Baik (0.0 - 1.2): <strong>{s.ohisStats.baikCount} org ({(s.ohisStats.baikPct * 100).toFixed(1)}%)</strong></span>
              <span>• Sedang (1.3 - 3.0): <strong>{s.ohisStats.sedangCount} org ({(s.ohisStats.sedangPct * 100).toFixed(1)}%)</strong></span>
              <span>• Buruk (3.1 - 6.0): <strong>{s.ohisStats.burukCount} org ({(s.ohisStats.burukPct * 100).toFixed(1)}%)</strong></span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-6 text-slate-700 dark:text-slate-300">
            <span>• Persentase Gusi Berdarah (Bleeding on Probing): <strong className="text-slate-900 dark:text-white">{(s.mukosaPct.gusiBerdarah * 100).toFixed(2)}%</strong></span>
            <span>• Persentase Lesi Mukosa Oral (Oral Mucosal Lesion): <strong className="text-slate-900 dark:text-white">{(s.mukosaPct.lesiMukosaOral * 100).toFixed(2)}%</strong></span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-rose-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          V. RENCANA TINDAK LANJUT &amp; SISTEM RUJUKAN
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-50/50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/50 space-y-1.5">
            <h4 className="font-extrabold text-slate-900 dark:text-white border-b pb-1 border-slate-200 dark:border-slate-700">A. Kebutuhan Perawatan Gigi:</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              <li>• Perlu Perawatan Segera: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.perluPerawatanSegera * 100).toFixed(1)}%</strong></li>
              <li>• Perlu Perawatan Tidak Segera: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.perluPerawatanTidakSegera * 100).toFixed(1)}%</strong></li>
              <li>• Memerlukan Rujukan Faskes Lanjutan: <strong className="text-rose-600 dark:text-rose-400">{(s.tindakLanjutPct.perluDirujuk * 100).toFixed(1)}%</strong></li>
            </ul>
          </div>

          <div className="bg-slate-50/50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/50 space-y-1.5">
            <h4 className="font-extrabold text-slate-900 dark:text-white border-b pb-1 border-slate-200 dark:border-slate-700">B. Distribusi Tujuan Rujukan:</h4>
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              <li>• Puskesmas: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.dirujukKePuskesmas * 100).toFixed(1)}%</strong></li>
              <li>• RS Umum: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.dirujukKeRSUmum * 100).toFixed(1)}%</strong></li>
              <li>• RSGM / RS Gigi &amp; Mulut: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.dirujukKeRSGM * 100).toFixed(1)}%</strong></li>
              <li>• Klinik Pratama: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.dirujukKeKlinikPratama * 100).toFixed(1)}%</strong></li>
              <li>• Klinik Utama: <strong className="text-slate-900 dark:text-white">{(s.tindakLanjutPct.dirujukKeKlinikUtama * 100).toFixed(1)}%</strong></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-xl border-l-4 border-rose-600 font-extrabold text-xs tracking-wider uppercase text-slate-900 dark:text-white">
          VI. REKOMENDASI KLINIS &amp; LEMBAR PENGESAHAN
        </div>
        <div className="bg-slate-50/50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/50 space-y-2 text-xs">
          <h4 className="font-extrabold text-slate-900 dark:text-white">Rekomendasi Program Kesehatan Gigi:</h4>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300 leading-relaxed">
            <li><strong>Edukasi &amp; Pengawasan Kebersihan Mulut:</strong> Tingkatkan sikat gigi massal dan demonstrasi teknik sikat gigi yang tepat bagi populasi dengan OHI-S sedang/buruk ({((s.ohisStats.sedangPct + s.ohisStats.burukPct) * 100).toFixed(1)}%).</li>
            <li><strong>Pelayanan Intervensi Dini &amp; Penambalan:</strong> Lakukan tumpatan/fissure sealant pada {(s.prevalence.hasCariesPct * 100).toFixed(1)}% responden dengan karies aktif sebelum keparahan meningkat.</li>
            <li><strong>Pemantauan Periodik &amp; Rujukan:</strong> Jadwalkan pemeriksaan berkala 6 bulan sekali dan fasilitasi rujukan bagi {(s.tindakLanjutPct.perluDirujuk * 100).toFixed(1)}% responden yang butuh faskes lanjutan.</li>
          </ol>
        </div>

        <div className="pt-6 grid grid-cols-2 gap-8 text-center text-xs font-semibold">
          <div>
            <p className="text-slate-500">Mengetahui,</p>
            <p className="text-slate-800 dark:text-slate-200">Pemeriksa / Koordinator Survey</p>
            <div className="h-16"></div>
            <p className="font-extrabold text-slate-900 dark:text-white underline">{currentUser?.nama || 'Nazwa Azkia'}</p>
            <p className="text-[11px] text-slate-500">SIP / NIP Terapis Gigi</p>
          </div>
          <div>
            <p className="text-slate-500">Disetujui oleh,</p>
            <p className="text-slate-800 dark:text-slate-200">Kepala {instansi.nama || 'PUSKESMAS / KLINIK HEALTH DENTAL CARE'}</p>
            <div className="h-16"></div>
            <p className="font-extrabold text-slate-900 dark:text-white underline">{instansi.kepala || 'drg. Sarah Rahmania, Sp.KGA'}</p>
            <p className="text-[11px] text-slate-500">NIP. {instansi.nip || '19880514 201201 2 003'}</p>
          </div>
        </div>
      </div>
    </div>
  );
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
  const [viewMode, setViewMode] = useState<'laporan' | 'grafik'>('laporan');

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
        const destKey = formatReferralTarget(r.tindakLanjut.dirujukKe);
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

  // Full Survey Biostatistical Report Stats
  const surveyStats = useMemo(() => calculateSurveyStats(filteredData), [filteredData]);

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
    .map(([key, value]) => {
      let cleanKey = key;
      if (cleanKey.toLowerCase().includes('penambalan komposit re') || cleanKey.toLowerCase().includes('penambalan komposit')) {
        cleanKey = 'Penambalan Komposit Resin';
      }
      return { 
        name: cleanKey.length > 25 ? cleanKey.substring(0, 25) + '...' : cleanKey, 
        fullName: cleanKey, 
        Jumlah: Number(value) 
      };
    })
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

  // Export Raw Respondents Excel (Clean Tabular 1 row = 1 respondent)
  const handleExportRawRespondentsSpss = () => {
    const rows = filteredData.map((r, i) => {
      const dis = r.ohis?.dis ?? 0;
      const cis = r.ohis?.cis ?? 0;
      const ohisScore = r.ohis?.ohisScore ?? (dis + cis);
      const ohisKat = r.ohis?.kategori || (ohisScore <= 1.2 ? 'Baik' : ohisScore <= 3.0 ? 'Sedang' : 'Buruk');

      const d = r.gigiSulung?.karies ?? 0;
      const e = r.gigiSulung?.dicabutKaries ?? 0;
      const f = r.gigiSulung?.tumpatanTanpaKaries ?? 0;
      const deft = r.deft ?? (d + e + f);

      const D = r.gigiTetap?.karies ?? 0;
      const M = r.gigiTetap?.dicabutKaries ?? 0;
      const F = r.gigiTetap?.tumpatanTanpaKaries ?? 0;
      const dmft = r.dmft ?? (D + M + F);

      return {
        'No': i + 1,
        'Nama_Pasien': r.nama,
        'Tanggal_Input': r.tanggalInput,
        'Jenis_Kelamin': r.jenisKelamin,
        'Umur': r.umur,
        'Kelompok_Umur': r.kelompokUmur || '-',
        'Pendidikan': r.pendidikan || '-',
        'Pekerjaan': r.pekerjaan || '-',
        'Alamat': r.alamat || '-',
        'DI_S': dis,
        'CI_S': cis,
        'OHIS_Score': Number(ohisScore.toFixed(2)),
        'Kategori_OHIS': ohisKat,
        'd_sulung': d,
        'e_sulung': e,
        'f_sulung': f,
        'deft_score': deft,
        'D_tetap': D,
        'M_tetap': M,
        'F_tetap': F,
        'dmft_score': dmft,
        'Gusi_Berdarah': r.jaringanLunak?.gusiBerdarah ? 'Ya' : 'Tidak',
        'Lesi_Mukosa': r.jaringanLunak?.lesiMukosaOral ? 'Ya' : 'Tidak',
        'Diagnosis': r.diagnosis || '-',
        'Tindakan': r.tindakan || '-',
        'Kebutuhan_Perawatan': r.tindakLanjut?.perluPerawatan ? 'Ya' : 'Tidak',
        'Perlu_Rujukan': r.tindakLanjut?.perluDirujuk ? 'Ya' : 'Tidak',
        'Tujuan_Rujukan': formatReferralTarget(r.tindakLanjut?.dirujukKe) || '-',
        'Pemeriksa': formatSurveyorName(r.consent?.examinerName || r.createdBy)
      };
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Data_Responden');
    XLSX.writeFile(wb, `Data_Mentah_Responden_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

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
    exportToPdf(filteredData, currentSessionName);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-1 animate-fadeIn" id="statistik-view-root">
      
      {/* Header Banner - Teal/Emerald Theme */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-700 text-white rounded-3xl p-6 sm:p-7 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-10">
          <TrendingUp className="w-80 h-80 text-teal-100" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-teal-50 text-xs font-semibold mb-2.5 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-teal-200" />
              <span>Ringkasan Evaluasi Realtime</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight font-display text-white">
              Analisis &amp; Statistik Kesehatan Gigi
            </h1>
            <p className="text-teal-100/90 text-xs sm:text-sm mt-1 max-w-xl font-medium">
              Dashboard indikator kesehatan gigi &amp; mulut untuk pemantauan cepat dan ekspor laporan resmi.
            </p>
          </div>

          {/* Action Header Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <button
              onClick={() => setShowPrintPreview(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/30 rounded-xl text-xs font-bold transition shadow-xs backdrop-blur-md cursor-pointer"
            >
              <Eye className="w-4 h-4 text-teal-200" />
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
              <FileDown className="w-4 h-4 text-teal-400" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Info Bar */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs no-print">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
          <Activity className="w-4 h-4 text-teal-600" />
          <span>Dashboard Analisis Deskriptif Univariat</span>
        </div>
        <div className="text-xs font-bold text-slate-500 flex items-center gap-2">
          <span>Total Responden Terfilter:</span>
          <span className="px-2.5 py-1 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 rounded-lg text-xs font-black font-mono">
            {surveyStats.totalRespondents} Pasien
          </span>
        </div>
      </div>

      <div className="space-y-6">
        {/* KPI Indicator Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-indicator-cards">
        {/* Card 1: Total Responden */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-teal-100/80 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Responden</p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-display mt-1">{stats.total} Pasien</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Sesuai filter terpilih</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-100/80 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold border border-teal-200/60 dark:border-teal-900/40">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Rata-Rata OHI-S */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-teal-100/80 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-xs">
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
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Rentang: {stats.ohis.min.toFixed(1)} - {stats.ohis.max.toFixed(1)}</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold border border-emerald-200/60 dark:border-emerald-900/40">
            <Activity className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Rata-Rata DMF-T & def-t */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-3xl flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">Rata-Rata DMF-T &amp; def-t</p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white font-display">{stats.indices.meanDmft.toFixed(2)}</h3>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                stats.indices.meanDmft === 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' :
                stats.indices.meanDmft < 2.7 ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' :
                stats.indices.meanDmft < 4.5 ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' :
                'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              }`}>
                WHO: {
                  stats.indices.meanDmft === 0 ? 'Bebas Karies' :
                  stats.indices.meanDmft < 1.2 ? 'Sangat Rendah' :
                  stats.indices.meanDmft < 2.7 ? 'Rendah' :
                  stats.indices.meanDmft < 4.5 ? 'Sedang' : 'Tinggi'
                }
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">def-t (Gigi Sulung): {stats.indices.meanDeft.toFixed(2)}</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold border border-teal-100 dark:border-teal-900/30">
            <Stethoscope className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Pasien Dirujuk */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-teal-100/80 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pasien Dirujuk</p>
            <h3 className="text-2xl font-black text-teal-600 dark:text-teal-400 font-display mt-1">{stats.referral.totalReferred} Pasien</h3>
            <p className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold mt-0.5">{stats.referral.referredPct.toFixed(1)}% Dari Total</p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-100/80 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold border border-teal-200/60 dark:border-teal-900/40">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Action Bar Data Responden (Raw Data SPSS Ready) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold shrink-0 border border-teal-200/60 dark:border-teal-800/40">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">Ekspor Data Mentah Responden (Format Tabular)</h4>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Data mentah pasien/responden yang telah diinput tanpa merge cell, siap diimpor untuk pengolahan data.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleExportRawRespondentsSpss}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <FileDown className="w-4 h-4 text-teal-100" />
            <span>Export Data Responden (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Concise Bullet Points Summary Box */}
      <div className="p-5 border border-teal-200/80 dark:border-teal-900/40 bg-teal-50/50 dark:bg-teal-950/20 rounded-2xl">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4.5 h-4.5 text-teal-600 dark:text-teal-400" />
          <h3 className="text-xs font-bold text-teal-950 dark:text-teal-200 uppercase tracking-wider font-display">
            Catatan Ringkasan Laporan Kesehatan
          </h3>
        </div>

        {stats.total === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada data responden untuk ditampilkan.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
            {bulletPointsSummary.map((pt, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-3 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-teal-100/80 dark:border-slate-800">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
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
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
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
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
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
                <Bar dataKey="Jumlah" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Top Diagnoses */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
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
                <Bar dataKey="Jumlah" fill="#14b8a6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Top Treatments */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs">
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
                <Bar dataKey="Jumlah" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Detailed Tables 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Table 1: Indeks Karies Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Rincian Komponen Karies (DMF-T &amp; def-t)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider font-extrabold text-[10px]">
                  <th className="py-2.5 px-3">Komponen Indeks</th>
                  <th className="py-2.5 px-3 text-right">Gigi Tetap (DMF-T)</th>
                  <th className="py-2.5 px-3 text-right">Gigi Sulung (def-t)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 text-slate-700 dark:text-slate-300">
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold">Gigi Berlubang (D / d)</td>
                  <td className="py-2.5 px-3 text-right font-bold text-rose-600 dark:text-rose-400 font-mono">{stats.indices.meanD.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-rose-600 dark:text-rose-400 font-mono">{stats.indices.meand.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold">Gigi Dicabut (M / e)</td>
                  <td className="py-2.5 px-3 text-right font-bold text-amber-600 dark:text-amber-400 font-mono">{stats.indices.meanM.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-amber-600 dark:text-amber-400 font-mono">{stats.indices.meane.toFixed(2)}</td>
                </tr>
                <tr className="even:bg-slate-50/50 dark:even:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold">Gigi Ditumpat (F / f)</td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono">{stats.indices.meanF.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono">{stats.indices.meanf.toFixed(2)}</td>
                </tr>
                <tr className="bg-teal-50/60 dark:bg-teal-950/30 font-bold">
                  <td className="py-2.5 px-3 text-teal-900 dark:text-teal-200">Indeks Kumulatif Rata-Rata</td>
                  <td className="py-2.5 px-3 text-right text-teal-700 dark:text-teal-300 font-mono text-sm">{stats.indices.meanDmft.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right text-teal-700 dark:text-teal-300 font-mono text-sm">{stats.indices.meanDeft.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Surveyor Contributions */}
        <div className="bg-white dark:bg-slate-900 p-5 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
          <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display mb-3">
            Kontribusi Pemeriksa / Surveyor
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider font-extrabold text-[10px]">
                  <th className="py-2.5 px-3">Nama Pemeriksa / Surveyor</th>
                  <th className="py-2.5 px-3 text-right">Responden</th>
                  <th className="py-2.5 px-3 text-right">Persentase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 text-slate-700 dark:text-slate-300">
                {Object.entries(stats.examiners).map(([ex, count]) => (
                  <tr key={ex} className="even:bg-slate-50/50 dark:even:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{formatSurveyorName(ex)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-600 dark:text-teal-400">{count}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500">{(((count as number) / stats.total) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                <Printer className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white font-display">
                  Pratinjau Cetak Laporan Analisis Kesehatan Gigi
                </h2>
              </div>
              <button
                onClick={() => setShowPrintPreview(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Content Sample */}
            <div id="printable-report">
              <RenderFormalReport
                s={surveyStats}
                currentSessionName={currentSessionName}
                currentUser={currentUser}
              />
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
                  handleExportPdf();
                }}
                className="px-4 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <FileText className="w-4 h-4 text-rose-400" />
                <span>Unduh File PDF</span>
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
