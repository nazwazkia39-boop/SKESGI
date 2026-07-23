import React, { useState, useMemo } from 'react';
import { 
  History, 
  Search, 
  Calendar, 
  FileText, 
  Award, 
  PlusCircle, 
  AlertCircle, 
  ArrowUpDown, 
  User, 
  Stethoscope, 
  Activity, 
  BookOpen, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Clock
} from 'lucide-react';
import { RespondentData } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface RespondentHistoryProps {
  respondents: RespondentData[];
  onSelectRespondentForForm?: (nama: string) => void;
}

export default function RespondentHistory({ respondents, onSelectRespondentForForm }: RespondentHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedRespondentName, setSelectedRespondentName] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [expandedVisitId, setExpandedVisitId] = useState<string | null>(null);

  // Group respondents by name (case insensitive)
  const groupedHistory = useMemo(() => {
    const groups: Record<string, RespondentData[]> = {};
    
    respondents.forEach(r => {
      const nameKey = r.nama.trim().toUpperCase();
      if (!groups[nameKey]) {
        groups[nameKey] = [];
      }
      groups[nameKey].push(r);
    });

    // Sort visits within each group by date
    Object.keys(groups).forEach(key => {
      groups[key].sort((a, b) => {
        const dateA = new Date(a.tanggalInput || a.createdAt || 0).getTime();
        const dateB = new Date(b.tanggalInput || b.createdAt || 0).getTime();
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      });
    });

    return groups;
  }, [respondents, sortOrder]);

  // Unique patient names list with summarized metadata
  const uniquePatients = useMemo(() => {
    return Object.keys(groupedHistory).map(nameKey => {
      const visits = groupedHistory[nameKey];
      const latestVisit = visits[0]; // sorted based on sortOrder
      return {
        key: nameKey,
        displayName: latestVisit.nama, // preserve original casing
        totalVisits: visits.length,
        latestDate: latestVisit.tanggalInput,
        gender: latestVisit.jenisKelamin,
        age: latestVisit.umur,
        education: latestVisit.pendidikan,
        occupation: latestVisit.pekerjaan,
        latestDmft: latestVisit.dmft,
        latestDeft: latestVisit.deft
      };
    });
  }, [groupedHistory]);

  // Filter patient list based on search query
  const filteredPatients = useMemo(() => {
    return uniquePatients.filter(p => {
      const matchName = p.displayName.toLowerCase().includes(searchQuery.toLowerCase());
      
      // Date filtering applies to the latest visit
      let matchDate = true;
      if (startDate) {
        matchDate = matchDate && p.latestDate >= startDate;
      }
      if (endDate) {
        matchDate = matchDate && p.latestDate <= endDate;
      }

      return matchName && matchDate;
    });
  }, [uniquePatients, searchQuery, startDate, endDate]);

  // Get active visits list for the currently selected patient name key
  const activeVisits = useMemo(() => {
    if (!selectedRespondentName) return [];
    return groupedHistory[selectedRespondentName] || [];
  }, [selectedRespondentName, groupedHistory]);

  // Auto expand the first visit when selecting a patient
  React.useEffect(() => {
    if (activeVisits.length > 0) {
      setExpandedVisitId(activeVisits[0].id || 'visit-0');
    } else {
      setExpandedVisitId(null);
    }
  }, [activeVisits]);

  // Auto select first patient if none selected
  React.useEffect(() => {
    if (!selectedRespondentName && filteredPatients.length > 0) {
      setSelectedRespondentName(filteredPatients[0].key);
    }
  }, [filteredPatients, selectedRespondentName]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
  };

  const getOhisBadgeColor = (kategori?: string) => {
    if (kategori === 'Baik') return 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50';
    if (kategori === 'Sedang') return 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50';
    return 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="history-container">
      
      {/* Left Column: Patient Directory (span 4/12) */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4 flex flex-col h-[calc(100vh-140px)] min-h-[500px]">
        
        {/* Title */}
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="w-9 h-9 bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 rounded-xl flex items-center justify-center">
            <History className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider font-display">Daftar Pasien</h3>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">Daftar rekam medis pasien</p>
          </div>
        </div>

        {/* Directory Search & Filter Controls */}
        <div className="space-y-2.5 shrink-0">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-slate-400" />
            </span>
            <input
              type="text"
              placeholder="Cari nama pasien..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Mulai Tanggal</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Selesai Tanggal</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/60">
            <button
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-1 text-[10px] font-black text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 transition cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Urutan: {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
            </button>

            {(searchQuery || startDate || endDate) && (
              <button
                onClick={handleResetFilters}
                className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Directory List Container */}
        <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800/50 pr-1">
          {filteredPatients.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <User className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs font-bold">Pasien tidak ditemukan</p>
              <p className="text-[10px] text-slate-400 mt-1">Harap sesuaikan kata kunci pencarian Anda</p>
            </div>
          ) : (
            filteredPatients.map(patient => {
              const isSelected = selectedRespondentName === patient.key;
              return (
                <button
                  key={patient.key}
                  onClick={() => setSelectedRespondentName(isSelected ? null : patient.key)}
                  className={`w-full text-left p-3.5 rounded-2xl flex items-start gap-3 transition-all duration-200 cursor-pointer border mt-1.5 ${
                    isSelected
                      ? 'bg-teal-600/10 border-teal-200 text-teal-950 dark:bg-teal-950/20 dark:border-teal-900/60 dark:text-white'
                      : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}>
                    <User className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-black truncate leading-tight">{patient.displayName}</h4>
                    <div className="flex flex-wrap gap-x-2 items-center text-[10px] text-slate-400 mt-1 font-bold">
                      <span>{patient.gender}</span>
                      <span>•</span>
                      <span>{patient.age} Th</span>
                      <span>•</span>
                      <span className="text-teal-600 dark:text-teal-400 font-extrabold">{patient.totalVisits} Kunjungan</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Timeline details (span 8/12) */}
      <div className="lg:col-span-8 flex flex-col space-y-4">
        {!selectedRespondentName ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-12 text-center h-full flex flex-col justify-center items-center shadow-xs">
            <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 rounded-2xl flex items-center justify-center mb-4 border border-slate-100 dark:border-slate-800">
              <History className="w-8 h-8 animate-pulse" />
            </div>
            <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider font-display">Pilih Pasien</h3>
            <p className="text-xs text-slate-400 mt-2 max-w-sm font-semibold">
              Pilih salah satu pasien di direktori sebelah kiri untuk melihat rekam medis, garis waktu pemeriksaan, serta hasil klinis lengkap dari seluruh kunjungan mereka.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            
            {/* Patient Header Summary Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 bg-teal-600 text-white rounded-2xl flex items-center justify-center shadow-md shadow-teal-600/20 shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-md font-black text-slate-900 dark:text-white font-display leading-tight">
                    {activeVisits[0]?.nama}
                  </h3>
                  <div className="flex flex-wrap gap-x-3 items-center text-xs text-slate-400 font-bold mt-1">
                    <span>{activeVisits[0]?.jenisKelamin}</span>
                    <span>•</span>
                    <span>{activeVisits[0]?.umur} Tahun</span>
                    <span>•</span>
                    <span>Pendidikan: {activeVisits[0]?.pendidikan}</span>
                    <span>•</span>
                    <span>Pekerjaan: {activeVisits[0]?.pekerjaan}</span>
                  </div>
                </div>
              </div>

              {onSelectRespondentForForm && (
                <button
                  onClick={() => onSelectRespondentForForm(activeVisits[0]?.nama)}
                  className="px-4 py-2 bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400 text-xs font-black rounded-xl border border-teal-100 dark:border-teal-900/40 transition cursor-pointer"
                >
                  Pemeriksaan Baru
                </button>
              )}
            </div>

            {/* Timeline visits */}
            <div className="space-y-5 relative pl-6 before:absolute before:inset-y-0 before:left-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {activeVisits.map((visit, index) => {
                const visitId = visit.id || `visit-${index}`;
                const isExpanded = expandedVisitId === visitId;
                const formattedDate = new Date(visit.tanggalInput).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                });

                return (
                  <div key={visitId} className="relative space-y-2">
                    
                    {/* Timeline Node Icon */}
                    <div className={`absolute -left-[23px] top-1 w-4 h-4 rounded-full border-2 bg-white dark:bg-slate-900 z-10 flex items-center justify-center transition ${
                      index === 0 ? 'border-teal-600 scale-110' : 'border-slate-400'
                    }`}>
                      {index === 0 && <div className="w-1.5 h-1.5 bg-teal-600 rounded-full animate-ping" />}
                    </div>

                    {/* Visit Header Banner */}
                    <div 
                      onClick={() => setExpandedVisitId(isExpanded ? null : visitId)}
                      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs hover:shadow-xs transition duration-200 cursor-pointer flex justify-between items-center"
                    >
                      <div className="flex items-center gap-3">
                        <Calendar className="w-4.5 h-4.5 text-teal-600" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800 dark:text-white">{formattedDate}</span>
                            {index === 0 && (
                              <span className="px-2 py-0.5 bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-400 text-[8px] font-black uppercase rounded-full border border-teal-100/50">Kunjungan Terbaru</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1 font-bold">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>Pemeriksa: {visit.createdBy}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="hidden sm:flex gap-1.5">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-300 rounded-md font-mono font-black text-[9px] border border-slate-200/30">DMF-T: {visit.dmft}</span>
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-300 rounded-md font-mono font-black text-[9px] border border-slate-200/30">def-t: {visit.deft}</span>
                          {visit.ohis && (
                            <span className={`px-2 py-0.5 rounded-md font-mono font-black text-[9px] border uppercase ${getOhisBadgeColor(visit.ohis.kategori)}`}>
                              OHI-S: {visit.ohis.ohisScore.toFixed(1)} ({visit.ohis.kategori})
                            </span>
                          )}
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                      </div>
                    </div>

                    {/* Expanded Visit Details */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden bg-white dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4"
                        >
                          
                          {/* 1. Indeks Utama Grid */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="p-3 bg-teal-50/50 dark:bg-slate-800/40 rounded-xl border border-teal-100/30 dark:border-slate-800">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Indeks Keparahan DMF-T</span>
                              <div className="flex items-baseline gap-1.5 mt-1">
                                <span className="text-xl font-black text-teal-700 dark:text-teal-400 font-mono leading-none">{visit.dmft}</span>
                                <span className="text-[9px] text-slate-400 font-bold font-mono">D:{visit.gigiTetap.karies} M:{visit.gigiTetap.dicabutKaries} F:{visit.gigiTetap.tumpatanTanpaKaries}</span>
                              </div>
                            </div>

                            <div className="p-3 bg-emerald-50/50 dark:bg-slate-800/40 rounded-xl border border-emerald-100/30 dark:border-slate-800">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Indeks Keparahan def-t</span>
                              <div className="flex items-baseline gap-1.5 mt-1">
                                <span className="text-xl font-black text-emerald-700 dark:text-emerald-400 font-mono leading-none">{visit.deft}</span>
                                <span className="text-[9px] text-slate-400 font-bold font-mono">d:{visit.gigiSulung.karies} e:{visit.gigiSulung.dicabutKaries} f:{visit.gigiSulung.tumpatanTanpaKaries}</span>
                              </div>
                            </div>

                            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/30 dark:border-slate-800">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Indeks Kebersihan Mulut OHI-S</span>
                              {visit.ohis ? (
                                <div className="flex items-baseline gap-1.5 mt-1">
                                  <span className="text-xl font-black text-slate-800 dark:text-white font-mono leading-none">{visit.ohis.ohisScore.toFixed(2)}</span>
                                  <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-black border uppercase ${getOhisBadgeColor(visit.ohis.kategori)}`}>
                                    {visit.ohis.kategori}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-bold block mt-1.5">Tidak dilakukan scoring OHI-S</span>
                              )}
                            </div>
                          </div>

                          {/* 2. Diagnosis, Tindakan, Edukasi */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                <Stethoscope className="w-4 h-4 text-rose-500 shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-wider">Diagnosis Klinis</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 font-bold leading-relaxed whitespace-pre-wrap">
                                {visit.diagnosis || 'Karies terhenti / gingivitis ringan akibat plak.'}
                              </p>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                <Activity className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-wider">Rencana Tindakan (RTL)</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 font-bold leading-relaxed whitespace-pre-wrap">
                                {visit.tindakan || (visit.tindakLanjut.perluPerawatanSegera ? 'Rencana tumpatan segera.' : 'Pembersihan karang gigi / scaling.')}
                              </p>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                <BookOpen className="w-4 h-4 text-teal-500 shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-wider">Edukasi &amp; Konseling</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 font-bold leading-relaxed whitespace-pre-wrap">
                                {visit.edukasi || 'Sikat gigi 2x sehari menggunakan pasta gigi berfluoride.'}
                              </p>
                            </div>
                          </div>

                          {/* 3. Gusi, Mukosa & Referral Details */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="bg-slate-50 dark:bg-slate-850 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 text-xs font-bold space-y-1.5 text-slate-600 dark:text-slate-400">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Status Gusi &amp; Mukosa</span>
                              <div className="flex justify-between">
                                <span>Gusi Berdarah (BOP)</span>
                                <span className={visit.mukosa.gusiBerdarah ? 'text-rose-500 font-black' : 'text-slate-400'}>
                                  {visit.mukosa.gusiBerdarah ? 'YA' : 'TIDAK'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Lesi Mukosa Oral (LMO)</span>
                                <span className={visit.mukosa.lesiMukosaOral ? 'text-rose-500 font-black' : 'text-slate-400'}>
                                  {visit.mukosa.lesiMukosaOral ? 'YA' : 'TIDAK'}
                                </span>
                              </div>
                            </div>

                            <div className="bg-slate-50 dark:bg-slate-850 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 text-xs font-bold space-y-1.5 text-slate-600 dark:text-slate-400">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Status Rujukan Medis</span>
                              <div className="flex justify-between">
                                <span>Perlu Rujukan Klinis</span>
                                <span className={visit.tindakLanjut.perluDirujuk ? 'text-teal-600 dark:text-teal-400 font-black' : 'text-slate-400'}>
                                  {visit.tindakLanjut.perluDirujuk ? 'YA' : 'TIDAK'}
                                </span>
                              </div>
                              {visit.tindakLanjut.perluDirujuk && (
                                <div className="flex justify-between">
                                  <span>Fasilitas Tujuan</span>
                                  <span className="text-teal-600 dark:text-teal-400 font-black uppercase">
                                    {visit.tindakLanjut.dirujukKe.replace('_', ' ')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* 4. Consent Digital Attachment Indicator */}
                          {visit.consent?.approved && (
                            <div className="flex items-center justify-between p-3 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-xl border border-emerald-100/50 dark:border-emerald-900/40 text-xs">
                              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-400">
                                <FileText className="w-4.5 h-4.5 text-emerald-600" />
                                <span>Informed Consent Terlampir (Ditandatangani oleh {visit.consent.approvedName})</span>
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono font-bold">
                                Approved: {visit.consent.timestamp}
                              </div>
                            </div>
                          )}

                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                );
              })}
            </div>

          </div>
        )}
      </div>

    </div>
  );
}
