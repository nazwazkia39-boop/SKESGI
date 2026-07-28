import React, { useState } from 'react';
import { 
  Search, 
  Trash2, 
  Eye, 
  CheckCircle2, 
  User, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  AlertCircle, 
  FileText,
  Calendar
} from 'lucide-react';
import { RespondentData } from '../types';
import { formatReferralTarget, formatSurveyorName, exportReferralPdf } from '../lib/surveyEngine';
import Odontogram from './Odontogram';

interface RespondentsListProps {
  respondents: RespondentData[];
  onDeleteRespondent?: (id: string) => Promise<void>;
  onLoadMockData?: () => Promise<void>;
  onClearAllData?: () => Promise<void>;
}

export default function RespondentsList({ 
  respondents, 
  onDeleteRespondent
}: RespondentsListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [ageGroupFilter, setAgeGroupFilter] = useState('all');
  const [referralFilter, setReferralFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const [selectedRespondent, setSelectedRespondent] = useState<RespondentData | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Handle Filtering
  const filtered = respondents.filter(r => {
    const matchesSearch = r.nama.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGender = genderFilter === 'all' || r.jenisKelamin === genderFilter;
    const matchesAgeGroup = ageGroupFilter === 'all' || r.kelompokUmur === ageGroupFilter;
    
    let matchesReferral = true;
    if (referralFilter === 'rujuk') matchesReferral = r.tindakLanjut.perluDirujuk;
    else if (referralFilter === 'tidak') matchesReferral = !r.tindakLanjut.perluDirujuk;

    // Date Range Filter
    let matchesDate = true;
    const itemDateStr = r.tanggalInput || (r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '');
    if (startDate && itemDateStr && itemDateStr < startDate) matchesDate = false;
    if (endDate && itemDateStr && itemDateStr > endDate) matchesDate = false;
    
    return matchesSearch && matchesGender && matchesAgeGroup && matchesReferral && matchesDate;
  });

  // Pagination
  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedItems = filtered.slice(startIndex, startIndex + itemsPerPage);

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Apakah Anda yakin ingin menghapus data responden "${name}"? Tindakan ini akan menghapusnya dari cloud secara permanen.`)) {
      try {
        await onDeleteRespondent(id);
      } catch (err) {
        console.error("Gagal menghapus:", err);
        alert("Gagal menghapus responden dari Cloud Firestore.");
      }
    }
  };

  const renderIndexBadge = (val: number, limit: number) => {
    let color = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/40';
    if (val > 0 && val < limit) color = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/40';
    else if (val >= limit) color = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/40';
    return <span className={`text-xs font-bold font-mono px-2.5 py-0.5 rounded-full border ${color}`}>{val}</span>;
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-1 animate-fadeIn" id="respondents-list-root">
      
      {/* Filtering Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800" id="filters-container">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
              Daftar Pasien Responden ({filtered.length} Pasien dari {respondents.length} Total)
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(startDate || endDate || genderFilter !== 'all' || ageGroupFilter !== 'all' || referralFilter !== 'all' || searchTerm) && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setGenderFilter('all');
                  setAgeGroupFilter('all');
                  setReferralFilter('all');
                  setStartDate('');
                  setEndDate('');
                  setCurrentPage(1);
                }}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Search Input */}
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-rose-500" />
            <input
              type="text"
              placeholder="Cari nama responden..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs placeholder-slate-400 focus:outline-none focus:border-rose-500 transition"
            />
          </div>

          {/* Gender Select */}
          <select
            value={genderFilter}
            onChange={e => { setGenderFilter(e.target.value); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 text-xs focus:outline-none focus:border-rose-500 cursor-pointer font-semibold"
          >
            <option value="all">Semua Gender</option>
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>

          {/* Age Group Select */}
          <select
            value={ageGroupFilter}
            onChange={e => { setAgeGroupFilter(e.target.value); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 text-xs focus:outline-none focus:border-rose-500 cursor-pointer font-semibold"
          >
            <option value="all">Semua Kelompok Umur</option>
            <option value="5-10">Anak-anak (5-10 th)</option>
            <option value="10-18">Remaja (10-18 th)</option>
            <option value="18-60">Produktif (18-60 th)</option>
            <option value="60+">Lansia (60+ th)</option>
          </select>

          {/* Referral Status Select */}
          <select
            value={referralFilter}
            onChange={e => { setReferralFilter(e.target.value); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 text-xs focus:outline-none focus:border-rose-500 cursor-pointer font-semibold"
          >
            <option value="all">Semua Status Rujukan</option>
            <option value="rujuk">Memerlukan Rujukan</option>
            <option value="tidak">Tidak Perlu Rujukan</option>
          </select>

          {/* Date Range Controls */}
          <div className="flex items-center gap-2 md:col-span-3 lg:col-span-6 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 shrink-0 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-rose-500" /> Tanggal Examination:
            </span>
            <input 
              type="date"
              value={startDate}
              onChange={e => { setStartDate(e.target.value); setCurrentPage(1); }}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-mono focus:outline-none"
            />
            <span className="text-slate-400 font-bold">s/d</span>
            <input 
              type="date"
              value={endDate}
              onChange={e => { setEndDate(e.target.value); setCurrentPage(1); }}
              className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-mono focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Table Card wrapper */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xs border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-fadeIn" id="respondents-table-wrapper">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800 font-extrabold uppercase tracking-wider text-[10px]">
                <th className="py-4 px-4">Nama Responden</th>
                <th className="py-4 px-3">Umur</th>
                <th className="py-4 px-3">Gender</th>
                <th className="py-4 px-3 text-center">Indeks def-t</th>
                <th className="py-4 px-3 text-center">Indeks DMF-T</th>
                <th className="py-4 px-3">Mukosa</th>
                <th className="py-4 px-3">Tindak Lanjut</th>
                <th className="py-4 px-3">Petugas</th>
                <th className="py-4 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-300">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400 font-bold bg-white/25 dark:bg-slate-900/10">
                    Tidak ada responden yang cocok dengan kriteria pencarian atau filter.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={r.id} className="hover:bg-rose-50/20 dark:hover:bg-slate-800/40 even:bg-slate-50/40 dark:even:bg-slate-850/30 transition-colors duration-150">
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white truncate max-w-[150px]" title={r.nama}>
                      {r.nama}
                    </td>
                    <td className="py-3.5 px-3 font-semibold font-mono text-slate-800 dark:text-slate-200">{r.umur} th</td>
                    <td className="py-3.5 px-3">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold tracking-wide uppercase ${r.jenisKelamin === 'Laki-laki' ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-200' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/50'}`}>
                        {r.jenisKelamin === 'Laki-laki' ? 'L' : 'P'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {renderIndexBadge(r.deft, 3)}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {renderIndexBadge(r.dmft, 2)}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex flex-col gap-0.5 text-[10px] font-semibold">
                        {r.mukosa.gusiBerdarah && <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1"><span>•</span> Gusi Berdarah</span>}
                        {r.mukosa.lesiMukosaOral && <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1"><span>•</span> Lesi Mukosa</span>}
                        {!r.mukosa.gusiBerdarah && !r.mukosa.lesiMukosaOral && <span className="text-slate-400 dark:text-slate-500 font-medium">Normal / Sehat</span>}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      {r.tindakLanjut.perluDirujuk ? (
                        <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-rose-700 bg-rose-50 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-300 px-2.5 py-1 rounded-full">
                          Rujuk ({formatReferralTarget(r.tindakLanjut.dirujukKe)})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-full">
                          Mandiri
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400 text-[11px] font-bold">
                      {formatSurveyorName(r.createdBy)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setSelectedRespondent(r)}
                          className="p-2 bg-slate-50 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 rounded-xl transition duration-150 cursor-pointer"
                          title="Lihat Detail Pemeriksaan"
                          id={`btn-view-${r.id}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {r.tindakLanjut.perluDirujuk && (
                          <button
                            onClick={() => exportReferralPdf(r)}
                            className="p-2 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/40 rounded-xl transition duration-150 cursor-pointer"
                            title="Cetak Surat Rujukan Pasien (PDF)"
                            id={`btn-pdf-ref-${r.id}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteRespondent && (
                          <button
                            onClick={() => handleDelete(r.id!, r.nama)}
                            className="p-2 bg-slate-50 dark:bg-slate-800 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 rounded-xl transition duration-150 cursor-pointer"
                            title="Hapus Responden"
                            id={`btn-delete-${r.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="bg-slate-50/50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800/60 px-4 py-3.5 flex items-center justify-between" id="pagination-controls">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
              Menampilkan <strong>{startIndex + 1}</strong> - <strong>{Math.min(startIndex + itemsPerPage, filtered.length)}</strong> dari <strong>{filtered.length}</strong> responden
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition duration-150 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-slate-750 dark:text-slate-300 px-2 font-mono">Halaman {currentPage} / {totalPages}</span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition duration-150 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inspect Detail Modal (Dental Record Map) */}
      {selectedRespondent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn" id="respondent-detail-modal">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-500/10 dark:border-rose-400/5 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative animate-scaleIn">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-rose-700 to-rose-600 text-white px-6 py-5 rounded-t-3xl flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-rose-100 shadow-inner">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold tracking-tight">{selectedRespondent.nama}</h3>
                  <p className="text-[10px] text-rose-100 font-extrabold font-mono tracking-wide uppercase">Umur: {selectedRespondent.umur} Tahun | Gender: {selectedRespondent.jenisKelamin}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRespondent(null)}
                className="p-1.5 hover:bg-white/10 rounded-xl transition text-blue-100 cursor-pointer"
                id="btn-close-modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 text-sm text-slate-700 dark:text-slate-300">
              
              {/* Characteristics Summary */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-850 p-4 rounded-xl border border-slate-200/50 dark:border-slate-800 shadow-xs">
                <div>
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Pendidikan</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">{selectedRespondent.pendidikan || 'Tidak Sekolah'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Pekerjaan</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-white">{selectedRespondent.pekerjaan || 'Tidak Bekerja'}</span>
                </div>
              </div>

              {/* Comparative Tooth Chart Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Primary Teeth */}
                <div className="border border-emerald-200/30 bg-emerald-50/10 dark:bg-emerald-950/20 p-4 rounded-xl space-y-3 shadow-xs">
                  <div className="flex justify-between items-center border-b border-emerald-200/20 pb-2">
                    <span className="font-extrabold text-emerald-900 dark:text-emerald-300 text-[11px] uppercase tracking-wider">I. Gigi Sulung (Deciduous)</span>
                    <span className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-black px-2.5 py-0.5 rounded-full border border-emerald-200/20">def-t: {selectedRespondent.deft}</span>
                  </div>
                  <div className="space-y-2 text-xs font-medium">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Sehat</span>
                      <strong className="font-mono text-slate-900 dark:text-white font-black">{selectedRespondent.gigiSulung.sehat}</strong>
                    </div>
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Berlubang / Karies (d)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiSulung.karies}</strong>
                    </div>
                    <div className="flex justify-between text-amber-600 dark:text-amber-400">
                      <span>Dicabut karies (e)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiSulung.dicabutKaries}</strong>
                    </div>
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Tumpatan tanpa karies (f)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiSulung.tumpatanTanpaKaries}</strong>
                    </div>
                    {selectedRespondent.gigiSulung.tumpatanKaries > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Tumpatan dgn karies</span>
                        <strong className="font-mono font-black">{selectedRespondent.gigiSulung.tumpatanKaries}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Permanent Teeth */}
                <div className="border border-rose-200/30 bg-rose-50/10 dark:bg-rose-950/20 p-4 rounded-xl space-y-3 shadow-xs">
                  <div className="flex justify-between items-center border-b border-rose-200/20 pb-2">
                    <span className="font-extrabold text-rose-900 dark:text-pink-300 text-[11px] uppercase tracking-wider">II. Gigi Tetap (Permanent)</span>
                    <span className="bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-pink-300 font-mono text-[10px] font-black px-2.5 py-0.5 rounded-full border border-rose-200/20">DMF-T: {selectedRespondent.dmft}</span>
                  </div>
                  <div className="space-y-2 text-xs font-medium">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Sehat</span>
                      <strong className="font-mono text-slate-900 dark:text-white font-black">{selectedRespondent.gigiTetap.sehat}</strong>
                    </div>
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Berlubang / Karies (D)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiTetap.karies}</strong>
                    </div>
                    <div className="flex justify-between text-amber-600 dark:text-amber-400">
                      <span>Dicabut karies (M)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiTetap.dicabutKaries}</strong>
                    </div>
                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Tumpatan tanpa karies (F)</span>
                      <strong className="font-mono font-black">{selectedRespondent.gigiTetap.tumpatanTanpaKaries}</strong>
                    </div>
                    {selectedRespondent.gigiTetap.tumpatanKaries > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Tumpatan dgn karies</span>
                        <strong className="font-mono font-black">{selectedRespondent.gigiTetap.tumpatanKaries}</strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Visual Odontogram Record (Read-Only) */}
              <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                <Odontogram 
                  teethStatus={selectedRespondent.teethStatus || {}} 
                  readOnly={true} 
                />
              </div>

              {/* Mukosa Detail & Follow Up Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-slate-100 dark:border-slate-800/60 pt-5">
                <div className="space-y-2.5">
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Kondisi Mukosa Oral</span>
                  <div className="flex flex-col gap-1.5">
                    <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-bold border ${selectedRespondent.mukosa.gusiBerdarah ? 'text-rose-700 bg-rose-50 border-rose-150 dark:text-rose-400 dark:bg-rose-950/20 dark:border-rose-900/40' : 'text-slate-600 bg-slate-50 border-slate-150 dark:text-slate-350 dark:bg-slate-850 dark:border-slate-800'}`}>
                      {selectedRespondent.mukosa.gusiBerdarah ? '● Gusi Berdarah (BOP)' : '○ Gusi Sehat (Tanpa Berdarah)'}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-bold border ${selectedRespondent.mukosa.lesiMukosaOral ? 'text-amber-700 bg-amber-50 border-amber-150 dark:text-amber-400 dark:bg-amber-950/20 dark:border-amber-900/40' : 'text-slate-600 bg-slate-50 border-slate-150 dark:text-slate-350 dark:bg-slate-850 dark:border-slate-800'}`}>
                      {selectedRespondent.mukosa.lesiMukosaOral ? '● Ada Lesi Mukosa Oral' : '○ Mukosa Oral Normal'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Rencana Tindak Lanjut</span>
                  <div className="space-y-1.5 text-xs font-bold">
                    {selectedRespondent.tindakLanjut.perluPerawatanSegera && (
                      <div className="flex items-center gap-2 text-rose-700 bg-rose-50 border border-rose-150 dark:bg-rose-950/20 dark:border-rose-900/40 px-3 py-2 rounded-xl">
                        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" /> Perlu Perawatan Segera
                      </div>
                    )}
                    {selectedRespondent.tindakLanjut.perluPerawatanTidakSegera && (
                      <div className="flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-150 dark:bg-amber-950/20 dark:border-amber-900/40 px-3 py-2 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" /> Perlu Perawatan Rutin
                      </div>
                    )}
                    <div className={`p-3 rounded-xl border ${selectedRespondent.tindakLanjut.perluDirujuk ? 'bg-rose-50/50 border-rose-150 dark:bg-rose-950/20 dark:border-rose-900/40' : 'bg-emerald-50/50 border-emerald-150 dark:bg-emerald-950/20 dark:border-emerald-900/40'}`}>
                      <strong className="block text-[9px] uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-1">Rujukan Faskes</strong>
                      <span className="font-bold text-slate-800 dark:text-pink-300 text-xs">
                        {selectedRespondent.tindakLanjut.perluDirujuk 
                          ? `Dirujuk ke ${formatReferralTarget(selectedRespondent.tindakLanjut.dirujukKe)}` 
                          : 'Tidak memerlukan rujukan lanjutan'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Plaque Analysis Result (If Attached) */}
              {selectedRespondent.plaqueAnalysis && (
                <div className="border border-rose-200/50 dark:border-rose-900/40 bg-gradient-to-r from-rose-50/40 to-pink-50/20 dark:from-rose-950/20 dark:to-slate-900 p-4 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-rose-200/30 pb-2">
                    <span className="font-extrabold text-rose-900 dark:text-rose-300 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-rose-600" /> Hasil AI Plak Detektor
                    </span>
                    <span className="bg-rose-600 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full">
                      Cakupan: {selectedRespondent.plaqueAnalysis.plaqueCoveragePercent}%
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Kategori OHI-S</span>
                      <strong className="text-slate-800 dark:text-slate-100 font-black">
                        {selectedRespondent.plaqueAnalysis.plaqueCategory} ({selectedRespondent.plaqueAnalysis.statusOHIS})
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Region Terdeteksi</span>
                      <strong className="text-slate-800 dark:text-slate-100 font-black">
                        {selectedRespondent.plaqueAnalysis.detectedAreasCount} Area Plak
                      </strong>
                    </div>
                  </div>

                  {selectedRespondent.plaqueAnalysis.recommendations && selectedRespondent.plaqueAnalysis.recommendations.length > 0 && (
                    <div className="space-y-1 text-xs pt-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Rekomendasi Utama:</span>
                      <p className="text-slate-700 dark:text-slate-300 font-semibold bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700">
                        {selectedRespondent.plaqueAnalysis.recommendations[0]}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 dark:bg-slate-800/40 px-6 py-4 rounded-b-3xl border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-3">
              {selectedRespondent.tindakLanjut.perluDirujuk ? (
                <button
                  onClick={() => exportReferralPdf(selectedRespondent)}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer transition duration-150 flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" /> Cetak Surat Rujukan Pasien (PDF)
                </button>
              ) : (
                <div />
              )}
              <button
                onClick={() => setSelectedRespondent(null)}
                className="px-5 py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-xl cursor-pointer transition duration-150"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
