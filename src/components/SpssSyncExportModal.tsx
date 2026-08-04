import React, { useState } from 'react';
import { 
  Database, 
  Download, 
  FileSpreadsheet, 
  FileCode, 
  CheckCircle2, 
  Copy, 
  Check, 
  HelpCircle, 
  X, 
  ShieldCheck, 
  Table, 
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { RespondentData } from '../types';
import { 
  SPSS_VARIABLE_DEFINITIONS, 
  generateSpssNumericCsvData, 
  generateSpssAutoSyncSyntax, 
  downloadSpssDataAndSyntaxBundle 
} from '../lib/spssSyncEngine';

interface SpssSyncExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  respondents: RespondentData[];
  currentSessionName?: string;
}

export default function SpssSyncExportModal({
  isOpen,
  onClose,
  respondents,
  currentSessionName = 'Survei Kesehatan Gigi'
}: SpssSyncExportModalProps) {
  const [activeTab, setActiveTab] = useState<'export' | 'mapping' | 'guide'>('export');
  const [copiedSps, setCopiedSps] = useState(false);
  const [copiedCsv, setCopiedCsv] = useState(false);

  if (!isOpen) return null;

  const sampleCsv = generateSpssNumericCsvData(respondents.slice(0, 5));
  const sampleSps = generateSpssAutoSyncSyntax(respondents, currentSessionName);

  const handleCopySps = () => {
    navigator.clipboard.writeText(sampleSps);
    setCopiedSps(true);
    setTimeout(() => setCopiedSps(false), 2000);
  };

  const handleCopyCsv = () => {
    navigator.clipboard.writeText(generateSpssNumericCsvData(respondents));
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 2000);
  };

  const handleFullDownload = () => {
    downloadSpssDataAndSyntaxBundle(respondents, currentSessionName);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        
        {/* Modal Header */}
        <div className="bg-teal-900 text-white px-6 py-4 flex items-center justify-between border-b border-teal-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-800/80 rounded-xl border border-teal-700">
              <Database className="w-5 h-5 text-teal-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black font-mono tracking-wider uppercase flex items-center gap-2">
                Modul Ekspor Dataset &amp; Skrip Verifikasi
                <span className="px-2 py-0.5 rounded text-[10px] bg-teal-700 text-teal-200 font-bold">100% Presisi</span>
              </h2>
              <p className="text-[11px] text-teal-200 font-medium">
                Sesi: <strong>{currentSessionName}</strong> | Total Responden: <strong>{respondents.length} Pasien</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-teal-300 hover:text-white hover:bg-teal-800 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 px-6 pt-3 flex gap-2 shrink-0">
          <button
            onClick={() => setActiveTab('export')}
            className={`px-4 py-2 rounded-t-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border-t border-x ${
              activeTab === 'export'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 border-slate-300 dark:border-slate-700 -mb-px'
                : 'text-slate-500 border-transparent hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Download className="w-4 h-4 text-teal-600" />
            1. Unduh Dataset (.csv / .sav)
          </button>

          <button
            onClick={() => setActiveTab('mapping')}
            className={`px-4 py-2 rounded-t-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border-t border-x ${
              activeTab === 'mapping'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 border-slate-300 dark:border-slate-700 -mb-px'
                : 'text-slate-500 border-transparent hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Table className="w-4 h-4 text-teal-600" />
            2. Pemetaan Variabel ({SPSS_VARIABLE_DEFINITIONS.length} Variabel)
          </button>

          <button
            onClick={() => setActiveTab('guide')}
            className={`px-4 py-2 rounded-t-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border-t border-x ${
              activeTab === 'guide'
                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 border-slate-300 dark:border-slate-700 -mb-px'
                : 'text-slate-500 border-transparent hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <HelpCircle className="w-4 h-4 text-teal-600" />
            3. Petunjuk Impor &amp; Verifikasi
          </button>
        </div>

        {/* Modal Body Scrollable */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* TAB 1: EXPORT & BUNDLE ACTION */}
          {activeTab === 'export' && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* PRIMARY HIGH IMPACT ACTION BUTTON */}
              <div className="p-6 bg-gradient-to-r from-teal-900 to-slate-900 rounded-2xl border border-teal-700 shadow-lg text-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                      Utama / Recommended
                    </span>
                    <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                      Unduh Data (.csv / .sav)
                    </h3>
                    <p className="text-xs text-teal-200/90 leading-relaxed max-w-xl font-medium">
                      Unduh otomatis berkas tersinkronisasi: <strong>Dataset (.csv / .sav)</strong> dengan koding angka murni dan <strong>Skrip Verifikasi (.sps)</strong> yang secara instan menetapkan Label, Koding Nilai, dan Skala Ukur.
                    </p>
                  </div>

                  <button
                    onClick={handleFullDownload}
                    className="px-6 py-3.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-xl shadow-lg transition transform hover:-translate-y-0.5 flex items-center gap-2.5 cursor-pointer uppercase text-xs tracking-wider shrink-0"
                  >
                    <Download className="w-5 h-5 stroke-[2.5]" />
                    <span>Unduh Dataset &amp; Skrip Verifikasi</span>
                  </button>
                </div>
              </div>

              {/* DUAL SEPARATE FILE CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* File 1: CSV Data View */}
                <div className="bg-slate-50 dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                      <h4 className="text-xs font-black uppercase text-slate-800 dark:text-slate-100 font-mono">
                        a. Data View (.csv)
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded font-bold">
                      Koding Angka Murni
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Berisi baris data responden dalam angka numerik murni (misal: <code>1, 2, 1, 3.50, 0</code>) tanpa teks string liar agar kalkulasi presisi.
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleCopyCsv}
                      className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedCsv ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCsv ? 'Tersalin!' : 'Salin CSV'}</span>
                    </button>
                  </div>
                </div>

                {/* File 2: SPS Syntax File */}
                <div className="bg-slate-50 dark:bg-slate-850 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-5 h-5 text-teal-600" />
                      <h4 className="text-xs font-black uppercase text-slate-800 dark:text-slate-100 font-mono">
                        b. Syntax Script (.sps)
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-teal-700 dark:text-teal-400 bg-teal-100 dark:bg-teal-950/60 px-2 py-0.5 rounded font-bold">
                      Auto Variable View
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Instruksi otomatis SPSS untuk <code>VARIABLE LABELS</code>, <code>VALUE LABELS</code>, dan <code>VARIABLE LEVEL</code> (Nominal, Ordinal, Scale).
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={handleCopySps}
                      className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedSps ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSps ? 'Tersalin!' : 'Salin Syntax'}</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Sample Data Preview Box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black font-mono uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-teal-600" /> Preview Struktur Data Koding Angka (5 Sampel Responden):
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Comma Separated Values</span>
                </div>
                <div className="p-3 bg-slate-900 text-teal-300 font-mono text-[11px] rounded-xl overflow-x-auto max-h-36 leading-relaxed border border-slate-800 shadow-inner">
                  <pre>{sampleCsv}</pre>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: VARIABLE MAPPING & NUMERIC CODING DICTIONARY */}
          {activeTab === 'mapping' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="p-4 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/60 rounded-2xl text-xs space-y-1">
                <span className="font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider block font-mono">
                  Matriks Pemetaan Variabel (Variable &amp; Value Labels Dictionary)
                </span>
                <p className="text-slate-600 dark:text-slate-400">
                  Seluruh opsi teks pada kuesioner aplikasi secara otomatis terkonversi menjadi koding angka murni dalam database dan file ekspor SPSS.
                </p>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-700 dark:text-slate-200">
                      <th className="p-3 border-r border-slate-200 dark:border-slate-700">Variable Name</th>
                      <th className="p-3 border-r border-slate-200 dark:border-slate-700">Variable Label</th>
                      <th className="p-3 border-r border-slate-200 dark:border-slate-700">Measure</th>
                      <th className="p-3">Coding Mapping (Value Labels)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono text-[11px]">
                    {SPSS_VARIABLE_DEFINITIONS.map((v, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-850">
                        <td className="p-3 font-bold text-teal-700 dark:text-teal-400 border-r border-slate-200 dark:border-slate-800">
                          {v.name}
                        </td>
                        <td className="p-3 font-sans font-medium text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800">
                          {v.label}
                        </td>
                        <td className="p-3 border-r border-slate-200 dark:border-slate-800">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            v.measure === 'NOMINAL' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' :
                            v.measure === 'ORDINAL' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                            'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          }`}>
                            {v.measure}
                          </span>
                        </td>
                        <td className="p-3 font-sans">
                          {v.valueLabels ? (
                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(v.valueLabels).map(([code, text]) => (
                                <span key={code} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                                  <strong className="text-teal-600 dark:text-teal-400">{code}</strong> = {text}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Kontinu / Angka Desimal Murni</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: STEP-BY-STEP EXECUTION GUIDE IN SPSS */}
          {activeTab === 'guide' && (
            <div className="space-y-6 animate-fadeIn">
              
              <div className="bg-teal-50 dark:bg-teal-950/40 p-4 rounded-2xl border border-teal-200 dark:border-teal-900/60 flex items-center gap-3">
                <ShieldCheck className="w-6 h-6 text-teal-600 shrink-0" />
                <div className="text-xs">
                  <h4 className="font-extrabold text-teal-900 dark:text-teal-200 uppercase tracking-wider font-mono">
                    3 Langkah Cepat Sinkronisasi ke IBM SPSS Statistics
                  </h4>
                  <p className="text-slate-600 dark:text-slate-400 font-medium">
                    Ikuti petunjuk di bawah ini untuk mengimpor data dan mengaplikasikan label secara otomatis dalam hitungan detik.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Step 1 */}
                <div className="p-5 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="w-7 h-7 rounded-full bg-teal-600 text-white font-black flex items-center justify-center font-mono text-sm shadow-sm">
                    1
                  </div>
                  <h5 className="font-extrabold text-slate-900 dark:text-white font-mono uppercase">
                    Buka Data View (.csv)
                  </h5>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                    Buka aplikasi <strong>IBM SPSS Statistics</strong>. Pada menu utama, klik: <br/>
                    <code className="bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-[11px] text-teal-700 dark:text-teal-300">File &gt; Open &gt; Data</code><br/>
                    Pilih file <code>Data_SPSS_DentaSync.csv</code>.
                  </p>
                </div>

                {/* Step 2 */}
                <div className="p-5 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="w-7 h-7 rounded-full bg-teal-600 text-white font-black flex items-center justify-center font-mono text-sm shadow-sm">
                    2
                  </div>
                  <h5 className="font-extrabold text-slate-900 dark:text-white font-mono uppercase">
                    Buka Syntax (.sps)
                  </h5>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                    Di SPSS, pilih menu: <br/>
                    <code className="bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-[11px] text-teal-700 dark:text-teal-300">File &gt; Open &gt; Syntax</code><br/>
                    Buka file <code>Syntax_SPSS_DentaSync.sps</code> yang diunduh dari aplikasi ini.
                  </p>
                </div>

                {/* Step 3 */}
                <div className="p-5 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="w-7 h-7 rounded-full bg-teal-600 text-white font-black flex items-center justify-center font-mono text-sm shadow-sm">
                    3
                  </div>
                  <h5 className="font-extrabold text-slate-900 dark:text-white font-mono uppercase">
                    Jalankan Syntax (▶)
                  </h5>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                    Blok seluruh baris teks di jendela Syntax Editor (<kbd className="bg-slate-200 dark:bg-slate-800 px-1 rounded font-mono">Ctrl + A</kbd>), lalu tekan tombol <strong className="text-teal-600 dark:text-teal-400">Run Selection (▶)</strong> atau kombinasi <kbd className="bg-slate-200 dark:bg-slate-800 px-1 rounded font-mono">Ctrl + R</kbd>.
                  </p>
                </div>

              </div>

              {/* Copyable Syntax Box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-slate-700 dark:text-slate-300">
                    Auto-Generated SPSS Syntax Script:
                  </span>
                  <button
                    onClick={handleCopySps}
                    className="px-3 py-1 bg-teal-600 hover:bg-teal-500 text-white rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    {copiedSps ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSps ? 'Disalin!' : 'Salin Seluruh Syntax'}</span>
                  </button>
                </div>
                <div className="p-4 bg-slate-950 text-emerald-400 font-mono text-[11px] rounded-2xl overflow-x-auto max-h-48 border border-slate-800 shadow-inner">
                  <pre>{sampleSps}</pre>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
            <span>Format Dataset Disesuaikan Standar Industri &amp; Software Statistika</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleFullDownload}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Data (.csv / .sav)</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
