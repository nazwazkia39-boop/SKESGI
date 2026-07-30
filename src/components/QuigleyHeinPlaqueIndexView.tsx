import React, { useState } from 'react';
import { 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Info, 
  HelpCircle,
  Award,
  BookOpen,
  UserCheck,
  Calculator,
  RotateCcw,
  Search,
  ChevronRight,
  ShieldCheck,
  Check
} from 'lucide-react';
import { RespondentData, UserProfile } from '../types';

interface QuigleyHeinPlaqueIndexViewProps {
  respondents?: RespondentData[];
  onAttachToPatient?: (respondentId: string, plaqueIndexData: any) => Promise<void>;
  currentUser?: UserProfile | null;
}

// Teeth index list for standard Plaque Index measurement
const PLAQUE_TEETH_LIST = [
  { id: 't16', name: 'Gigi 16 (Geraham Kanan Atas)', labialLabel: 'Bukal (Luar)', lingualLabel: 'Palatal (Dalam)' },
  { id: 't11', name: 'Gigi 11 (Depan Kanan Atas)', labialLabel: 'Labial (Luar)', lingualLabel: 'Palatal (Dalam)' },
  { id: 't26', name: 'Gigi 26 (Geraham Kiri Atas)', labialLabel: 'Bukal (Luar)', lingualLabel: 'Palatal (Dalam)' },
  { id: 't36', name: 'Gigi 36 (Geraham Kiri Bawah)', labialLabel: 'Bukal (Luar)', lingualLabel: 'Lingual (Dalam)' },
  { id: 't31', name: 'Gigi 31 (Depan Kiri Bawah)', labialLabel: 'Labial (Luar)', lingualLabel: 'Lingual (Dalam)' },
  { id: 't46', name: 'Gigi 46 (Geraham Kanan Bawah)', labialLabel: 'Bukal (Luar)', lingualLabel: 'Lingual (Dalam)' }
];

// Simple score guides matching Slide 21
const SCORE_GUIDES = [
  {
    score: 0,
    title: 'Skor 0 - Bersih Sempurna',
    description: 'Tidak ada plak, debris, atau noda (stain) pada permukaan gigi.',
    color: 'emerald',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300',
    barFill: 'w-0',
    illustration: '⚪ Bebas Plak'
  },
  {
    score: 1,
    title: 'Skor 1 - Bintik Plak',
    description: 'Ada noda/bintik flek plak kecil di dekat tepi gusi (margin gingiva).',
    color: 'blue',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300',
    barFill: 'w-1/6',
    illustration: '💧 Bintik Tepi Gusi'
  },
  {
    score: 2,
    title: 'Skor 2 - Garis Plak',
    description: 'Terlihat garis plak yang jelas di sepanjang tepi gusi (margin gingiva).',
    color: 'teal',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300',
    barFill: 'w-2/6',
    illustration: '〰️ Garis Tepi Gusi'
  },
  {
    score: 3,
    title: 'Skor 3 - Plak 1/3 Gigi',
    description: 'Plak kotoran menutupi sampai 1/3 permukaan gigi.',
    color: 'amber',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300',
    barFill: 'w-3/6',
    illustration: '🟡 1/3 Bagian Gigi'
  },
  {
    score: 4,
    title: 'Skor 4 - Plak 2/3 Gigi',
    description: 'Plak kotoran menutupi 1/3 sampai 2/3 permukaan gigi.',
    color: 'orange',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-300',
    barFill: 'w-5/6',
    illustration: '🟠 2/3 Bagian Gigi'
  },
  {
    score: 5,
    title: 'Skor 5 - Plak >2/3 Gigi',
    description: 'Plak kotoran menutupi lebih dari 2/3 permukaan gigi (hampir seluruh gigi).',
    color: 'rose',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300',
    barFill: 'w-full',
    illustration: '🔴 >2/3 Bagian Gigi'
  }
];

export const QuigleyHeinPlaqueIndexView: React.FC<QuigleyHeinPlaqueIndexViewProps> = ({
  respondents = [],
  onAttachToPatient,
  currentUser
}) => {
  // Score state for each tooth surface (labial/bukal and lingual/palatal)
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    PLAQUE_TEETH_LIST.forEach(tooth => {
      initial[`${tooth.id}_labial`] = 0;
      initial[`${tooth.id}_lingual`] = 0;
    });
    return initial;
  });

  const [activeTab, setActiveTab] = useState<'calculator' | 'guide'>('calculator');
  const [showPatientModal, setShowPatientModal] = useState(false);
  const [searchPatientQuery, setSearchPatientQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Calculate total score and average index
  const surfaceKeys = Object.keys(scores);
  const examinedSurfacesCount = surfaceKeys.length;
  const totalScore = (Object.values(scores) as number[]).reduce((acc: number, curr: number) => acc + (curr >= 0 ? curr : 0), 0);
  const plaqueIndexScore = examinedSurfacesCount > 0 ? Number((totalScore / examinedSurfacesCount).toFixed(2)) : 0;

  // Interpretation derived from Slide 22
  // Skor 0 - 1 : Skor plak rendah (Gigi Bersih / Baik)
  // Skor ≥ 2 : Skor plak tinggi (Gigi Kurang Bersih / Perlu Ditingkatkan)
  const isGoodHygiene = plaqueIndexScore < 2.0;
  const kategoriText = isGoodHygiene ? 'Skor Plak Rendah (Gigi Bersih / Baik)' : 'Skor Plak Tinggi (Kurang Bersih / Perlu Ditingkatkan)';

  const handleScoreChange = (key: string, value: number) => {
    setScores(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleReset = () => {
    const resetState: Record<string, number> = {};
    PLAQUE_TEETH_LIST.forEach(tooth => {
      resetState[`${tooth.id}_labial`] = 0;
      resetState[`${tooth.id}_lingual`] = 0;
    });
    setScores(resetState);
    setSuccessMessage(null);
  };

  const handleAttachToPatient = async () => {
    if (!selectedPatientId || !onAttachToPatient) return;
    setIsSubmitting(true);
    try {
      const patient = respondents.find(r => r.id === selectedPatientId);
      const plaqueData = {
        scores,
        totalScore,
        examinedSurfacesCount,
        plaqueIndexScore,
        kategori: kategoriText,
        attachedToPatientName: patient?.nama || 'Pasien',
        timestamp: new Date().toISOString()
      };
      await onAttachToPatient(selectedPatientId, plaqueData);
      setSuccessMessage(`Hasil Indeks Plak Quigley-Hein berhasil disimpan untuk pasien: ${patient?.nama || 'Pasien'}`);
      setShowPatientModal(false);
    } catch (err) {
      console.error("Gagal menyimpan indeks plak:", err);
      alert("Terjadi kesalahan saat menyimpan rekam medis.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredPatients = respondents.filter(p => 
    p.nama.toLowerCase().includes(searchPatientQuery.toLowerCase()) ||
    (p.alamat && p.alamat.toLowerCase().includes(searchPatientQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8 animate-fadeIn" id="quigley-hein-plaque-index-view">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-teal-900 via-emerald-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-teal-800/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Standard Pengukuran Kebersihan Gigi &amp; Mulut</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-black font-display tracking-tight text-white">
            Pengukuran Indeks Plak Gigi (Quigley-Hein)
          </h2>
          <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed font-medium">
            Pengukuran sederhana untuk menilai tingkat kebersihan gigi dari penumpukan plak kotoran. Menggunakan skala penilaian skor 0 sampai 5 (Modifikasi Turesky-Gilmore-Glickman).
          </p>

          {/* Tab Switcher */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'calculator'
                  ? 'bg-white text-teal-950 shadow-sm'
                  : 'bg-teal-950/60 text-teal-200 hover:bg-teal-800/60'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>Hitung Indeks Plak</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'guide'
                  ? 'bg-white text-teal-950 shadow-sm'
                  : 'bg-teal-950/60 text-teal-200 hover:bg-teal-800/60'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Panduan Skor (0 - 5)</span>
            </button>
          </div>
        </div>
      </div>

      {/* SUCCESS NOTIFICATION */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center justify-between gap-3 animate-slideDown">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button 
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: CALCULATOR & INPUT MATRIX */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Scoring Matrix (7 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-5">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Lembar Penilaian Skor Plak Permukaan Gigi</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Pilihlah skor plak 0 - 5 untuk setiap permukaan luar (labial/bukal) dan dalam (lingual/palatal).
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>

              {/* Simple visual reference reminder */}
              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-slate-800/60 border border-teal-100 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 font-medium space-y-1">
                <span className="font-extrabold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-teal-600" />
                  <span>Keterangan Singkat Skor Plak:</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10px] font-bold">
                  <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded">0 = Bersih / Bebas Plak</span>
                  <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 rounded">1 = Bintik Plak Tepi Gusi</span>
                  <span className="px-2 py-0.5 bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 rounded">2 = Garis Plak Tepi Gusi</span>
                  <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 rounded">3 = Plak 1/3 Gigi</span>
                  <span className="px-2 py-0.5 bg-orange-100 dark:bg-orange-950 text-orange-800 dark:text-orange-300 rounded">4 = Plak 2/3 Gigi</span>
                  <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 rounded">5 = Plak &gt; 2/3 Gigi</span>
                </div>
              </div>

              {/* Tooth List & Buttons */}
              <div className="space-y-4">
                {PLAQUE_TEETH_LIST.map((tooth) => (
                  <div key={tooth.id} className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/60 dark:border-slate-800 space-y-3">
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100 block">
                      {tooth.name}
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      
                      {/* Labial / Bukal Surface */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                          Permukaan {tooth.labialLabel}:
                        </span>
                        <div className="flex gap-1 flex-wrap">
                          {[0, 1, 2, 3, 4, 5].map((val) => {
                            const currentVal = scores[`${tooth.id}_labial`];
                            const isSelected = currentVal === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => handleScoreChange(`${tooth.id}_labial`, val)}
                                className={`w-8 h-8 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center ${
                                  isSelected
                                    ? 'bg-teal-600 text-white shadow-xs scale-105'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Lingual / Palatal Surface */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                          Permukaan {tooth.lingualLabel}:
                        </span>
                        <div className="flex gap-1 flex-wrap">
                          {[0, 1, 2, 3, 4, 5].map((val) => {
                            const currentVal = scores[`${tooth.id}_lingual`];
                            const isSelected = currentVal === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => handleScoreChange(`${tooth.id}_lingual`, val)}
                                className={`w-8 h-8 rounded-xl font-black text-xs transition cursor-pointer flex items-center justify-center ${
                                  isSelected
                                    ? 'bg-teal-600 text-white shadow-xs scale-105'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                    </div>
                  </div>
                ))}
              </div>

            </div>
          </div>

          {/* Right Column: Calculated Results & Interpretation (5 Cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Results Display Box */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
              
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Hasil Perhitungan Indeks Plak</span>
                </h3>
              </div>

              {/* Formula & Total */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800 space-y-3 text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
                  Rumus Indeks Plak Quigley-Hein
                </span>
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 italic">
                  Indeks Plak = (Total Skor Semua Permukaan) ÷ (Jumlah Permukaan Gigi)
                </p>

                <div className="grid grid-cols-2 gap-3 pt-2 text-left">
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] font-extrabold text-slate-400 uppercase block">Total Skor Plak</span>
                    <span className="text-xl font-black font-mono text-slate-800 dark:text-slate-100">{totalScore}</span>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    <span className="text-[9px] font-extrabold text-slate-400 uppercase block">Jumlah Permukaan</span>
                    <span className="text-xl font-black font-mono text-slate-800 dark:text-slate-100">{examinedSurfacesCount}</span>
                  </div>
                </div>

                {/* Score Gauge */}
                <div className={`p-5 rounded-2xl border text-center space-y-2 mt-2 ${
                  isGoodHygiene
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60'
                }`}>
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">
                    Skor Indeks Plak Gigi (0.00 - 5.00)
                  </span>
                  <span className="text-4xl font-black font-display tracking-tight text-slate-900 dark:text-white block font-mono">
                    {plaqueIndexScore.toFixed(2)}
                  </span>
                  
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                    isGoodHygiene
                      ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100'
                      : 'bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100'
                  }`}>
                    {kategoriText}
                  </span>
                </div>
              </div>

              {/* Interpretasi Hasil Sederhana (Slide 22) */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>Interpretasi &amp; Penilaian Sederhana:</span>
                </h4>
                
                <div className="space-y-2 text-xs font-medium">
                  <div className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    isGoodHygiene ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}>
                    <span className="text-base">🟢</span>
                    <div>
                      <span className="font-extrabold block text-slate-900 dark:text-white">Skor 0 - 1 : Skor Plak Rendah (Bersih / Baik)</span>
                      <p className="text-[11px] font-normal mt-0.5">Penumpukan plak minimal. Kebersihan gigi sudah sangat baik. Pertahankan sikat gigi teratur 2x sehari.</p>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                    !isGoodHygiene ? 'bg-rose-50/80 border-rose-200 text-rose-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}>
                    <span className="text-base">🔴</span>
                    <div>
                      <span className="font-extrabold block text-slate-900 dark:text-white">Skor ≥ 2 : Skor Plak Tinggi (Kurang Bersih)</span>
                      <p className="text-[11px] font-normal mt-0.5">Penumpukan plak kotoran cukup tinggi. Perlu menyikat gigi lebih cermat dengan teknik yang benar, benang gigi, atau pembersihan kalkulus (scaling).</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action: Attach to patient record */}
              {onAttachToPatient && (
                <button
                  type="button"
                  onClick={() => setShowPatientModal(true)}
                  className="w-full py-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-2xl font-extrabold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Simpan ke Rekam Medis Pasien</span>
                </button>
              )}

            </div>
          </div>

        </div>
      )}

      {/* TAB 2: SIMPLE VISUAL GUIDANCE CARDS (Slide 21) */}
      {activeTab === 'guide' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
            
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-base font-black text-slate-900 dark:text-white font-display flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-teal-600" />
                <span>Pedoman Penilaian Skor Plak Quigley-Hein (Turesky et al. 1970)</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Gunakan cairan pemerah plak (disclosing solution) untuk mempermudah melihat penumpukan plak kotoran pada gigi.
              </p>
            </div>

            {/* Score 0 to 5 Grid Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {SCORE_GUIDES.map((item) => (
                <div key={item.score} className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/80 dark:border-slate-800 space-y-3 hover:shadow-sm transition">
                  <div className="flex items-center justify-between">
                    <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${item.badgeClass}`}>
                      Skor {item.score}
                    </span>
                    <span className="text-sm font-bold text-slate-600 dark:text-slate-400">
                      {item.illustration}
                    </span>
                  </div>

                  <h4 className="text-sm font-black text-slate-800 dark:text-slate-100">
                    {item.title}
                  </h4>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                    {item.description}
                  </p>

                  {/* Visual Coverage Meter */}
                  <div className="pt-2">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-1">
                      Estimasi Luas Plak Gigi:
                    </span>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                      <div className={`h-2.5 rounded-full bg-teal-500 transition-all ${item.barFill}`}></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Educational Background Box */}
            <div className="p-5 rounded-2xl bg-teal-50/50 dark:bg-slate-800/50 border border-teal-100 dark:border-slate-700 space-y-3 text-xs text-slate-700 dark:text-slate-300 font-medium">
              <h4 className="text-xs font-black uppercase tracking-wider text-teal-900 dark:text-teal-300 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-teal-600" />
                <span>Penjelasan Sederhana Mengenai Indeks Plak:</span>
              </h4>
              <ul className="list-disc list-inside space-y-1.5 leading-relaxed text-[11px]">
                <li><strong>Pengertian Sederhana:</strong> Indeks Plak adalah angka penanda seberapa bersih atau kotor gigi seseorang dari plak halus.</li>
                <li><strong>Apa itu Plak Gigi?</strong> Lapisan tipis kotoran berisi sisa makanan dan bakteri yang menempel pada gigi.</li>
                <li><strong>Cara Pengukuran:</strong> Gigi diwarnai dengan cairan khusus, lalu diperiksa area luar dan dalam untuk diberikan nilai 0 sampai 5.</li>
                <li><strong>Target Kebersihan:</strong> Diharapkan nilai Indeks Plak berada di angka <strong>0 - 1</strong> (Gigi Bersih/Rendah Plak).</li>
              </ul>
            </div>

          </div>
        </div>
      )}

      {/* MODAL: ATTACH TO PATIENT */}
      {showPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 animate-scaleIn">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-teal-600" />
                <span>Simpan Hasil ke Pasien</span>
              </h3>
              <button 
                onClick={() => setShowPatientModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer font-extrabold text-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 font-medium">
              Pilih nama pasien dari daftar rekam medis untuk menyimpan skor Indeks Plak Quigley-Hein ({plaqueIndexScore.toFixed(2)}):
            </p>

            {/* Patient Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input 
                type="text" 
                placeholder="Cari nama pasien..." 
                value={searchPatientQuery}
                onChange={(e) => setSearchPatientQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Patient Select List */}
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {filteredPatients.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Tidak ada pasien yang sesuai dengan kata kunci.</p>
              ) : (
                filteredPatients.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPatientId(p.id || '')}
                    className={`w-full p-3 rounded-2xl text-left text-xs transition cursor-pointer flex items-center justify-between ${
                      selectedPatientId === p.id
                        ? 'bg-teal-50 dark:bg-teal-950/60 border-2 border-teal-500 font-bold text-teal-900 dark:text-teal-200'
                        : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <div>
                      <span className="font-extrabold block text-slate-800 dark:text-slate-100">{p.nama}</span>
                      <span className="text-[10px] text-slate-500">{p.umur} Thn • {p.jenisKelamin}</span>
                    </div>
                    {selectedPatientId === p.id && <Check className="w-4 h-4 text-teal-600 shrink-0" />}
                  </button>
                ))
              )}
            </div>

            <div className="pt-2 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowPatientModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!selectedPatientId || isSubmitting}
                onClick={handleAttachToPatient}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold shadow-xs transition cursor-pointer flex items-center gap-2"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Rekam Medis'}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default QuigleyHeinPlaqueIndexView;
