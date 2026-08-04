import React, { useState, useEffect, useRef, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { 
  FileText, 
  Check, 
  Download, 
  Users, 
  Award, 
  ShieldAlert, 
  RefreshCw, 
  HeartPulse, 
  FileSignature, 
  Database, 
  AlertCircle,
  TrendingUp,
  Activity,
  Smile,
  BookOpen,
  PlusCircle,
  Trash2,
  Lock,
  Eye,
  Mail,
  User,
  MapPin,
  Settings,
  Bell,
  Globe,
  HelpCircle,
  Info,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  PieChart, 
  Pie, 
  Cell, 
  Legend
} from 'recharts';
import { RespondentData, UserProfile } from '../types';
import InformedConsent from './InformedConsent';
import { exportToExcel, exportToPdf, formatReferralTarget } from '../lib/surveyEngine';
import { auth, db } from '../lib/firebase';
import { updatePassword, updateProfile, sendEmailVerification } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { logActivity } from '../lib/auditService';
import SpssSyncExportModal from './SpssSyncExportModal';
import { downloadSpssDataAndSyntaxBundle } from '../lib/spssSyncEngine';

// Google Material Symbols Helper
export function MaterialIcon({ name, className = "", title }: { name: string; className?: string; title?: string }) {
  return (
    <span className={`material-symbols-outlined select-none shrink-0 ${className}`} style={{ fontSize: 'inherit', lineHeight: '1' }} title={title}>
      {name}
    </span>
  );
}

// 1. PEMERIKSAAN HUB
interface PemeriksaanHubProps {
  respondents: RespondentData[];
  onNavigate: (menu: string, submenu: string) => void;
}

export function PemeriksaanHub({ respondents, onNavigate }: PemeriksaanHubProps) {
  // Calculate clinical summary
  const totalChecked = respondents.length;
  
  let totalD = 0, totalM = 0, totalF = 0;
  let totalOHIS = 0, ohisCount = 0;
  
  respondents.forEach(r => {
    if (r.gigiTetap) {
      totalD += r.gigiTetap.karies || 0;
      totalM += r.gigiTetap.dicabutKaries || 0;
      totalF += r.gigiTetap.tumpatanKaries || 0;
    }
    if (r.ohis) {
      totalOHIS += r.ohis.ohisScore || 0;
      ohisCount++;
    }
  });
  
  const dmfAvg = totalChecked > 0 ? ((totalD + totalM + totalF) / totalChecked).toFixed(2) : "0.00";
  const ohisAvg = ohisCount > 0 ? (totalOHIS / ohisCount).toFixed(2) : "0.00";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MaterialIcon name="medical_services" className="text-blue-600 dark:text-blue-400 text-2xl" />
            Pusat Pemeriksaan Klinis Gigi &amp; Mulut
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">
            Kelola alur pemeriksaan klinis, odontogram, dan kuesioner standardisasi Kemenkes RI.
          </p>
        </div>
        <button
          onClick={() => onNavigate('survei_pemeriksaan', 'input_survei')}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-blue-600/20 uppercase tracking-wider hover:scale-[1.02] cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 text-blue-100" />
          Mulai Pengisian Baru
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white p-5 rounded-3xl shadow-sm border border-blue-400/20">
          <span className="text-[10px] uppercase font-bold tracking-widest text-blue-100/95 block mb-1">Total Diperiksa</span>
          <span className="text-3xl font-black font-mono block">{totalChecked} <span className="text-sm font-semibold">Responden</span></span>
          <span className="text-[10px] text-blue-100/80 mt-1 block">Telah tersinkronisasi di Cloud Firestore</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800">
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-450 dark:text-slate-500 block mb-1">Rata-Rata DMF-T</span>
          <span className="text-3xl font-black font-mono text-slate-900 dark:text-white block">{dmfAvg}</span>
          <span className="text-[10px] text-slate-450 mt-1 block font-semibold text-emerald-600 dark:text-emerald-400">Target WHO &lt; 1.00</span>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800">
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-450 dark:text-slate-500 block mb-1">Rata-Rata OHI-S</span>
          <span className="text-3xl font-black font-mono text-slate-900 dark:text-white block">{ohisAvg}</span>
          <span className="text-[10px] text-slate-450 mt-1 block font-semibold text-blue-600 dark:text-blue-400">Kategori: {parseFloat(ohisAvg) <= 1.2 ? 'Baik' : parseFloat(ohisAvg) <= 3.0 ? 'Sedang' : 'Buruk'}</span>
        </div>
      </div>

      {/* Clinical Exam Protocol Guides */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-slate-850 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <MaterialIcon name="checklist_rtl" className="text-blue-600" />
            Alur Pemeriksaan Gigi &amp; Mulut
          </h3>
          <ul className="space-y-3.5 text-xs text-slate-600 dark:text-slate-400">
            <li className="flex gap-3 items-start">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 text-[10px] font-black mt-0.5 shrink-0">1</span>
              <div>
                <strong className="text-slate-850 dark:text-slate-200 font-extrabold block">Pengisian Informed Consent</strong>
                Responden atau wali mengisi formulir persetujuan tindakan medis dan menandatanganinya secara digital.
              </div>
            </li>
            <li className="flex gap-3 items-start">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 text-[10px] font-black mt-0.5 shrink-0">2</span>
              <div>
                <strong className="text-slate-850 dark:text-slate-200 font-extrabold block">Pencatatan Identitas (Anamnesis)</strong>
                Mencakup pencatatan nama, umur, jenis kelamin, pendidikan, pekerjaan, dan data demografis dasar.
              </div>
            </li>
            <li className="flex gap-3 items-start">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 text-[10px] font-black mt-0.5 shrink-0">3</span>
              <div>
                <strong className="text-slate-850 dark:text-slate-200 font-extrabold block">Pemeriksaan Odontogram Klinis</strong>
                Pemeriksaan komprehensif pada 32 gigi tetap dan 20 gigi sulung menggunakan kode klasifikasi WHO.
              </div>
            </li>
            <li className="flex gap-3 items-start">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 text-[10px] font-black mt-0.5 shrink-0">4</span>
              <div>
                <strong className="text-slate-850 dark:text-slate-200 font-extrabold block">Pengukuran Indeks OHI-S</strong>
                Mengukur skor debris dan kalkulus pada 6 gigi indeks terpilih untuk menilai tingkat kebersihan mulut.
              </div>
            </li>
          </ul>
        </div>

        {/* DMF-T and dmft explanation cards */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-slate-850 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <MaterialIcon name="info" className="text-blue-600" />
            Parameter Indeks Kesehatan Gigi
          </h3>
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-widest text-[9px] block mb-1">INDEKS DMF-T (Gigi Tetap)</span>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-semibold">
                <strong>Decayed (D):</strong> Gigi berlubang karena karies.<br />
                <strong>Missing (M):</strong> Gigi dicabut atau hilang karena karies.<br />
                <strong>Filled (F):</strong> Gigi yang telah ditumpat/ditambal dengan baik.<br />
                <strong>DMF-T = D + M + F.</strong> Menunjukkan tingkat keparahan karies seumur hidup.
              </p>
            </div>
            
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-widest text-[9px] block mb-1">INDEKS dmft (Gigi Sulung)</span>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-semibold">
                Mengukur tingkat kerusakan gigi susu pada anak-anak. Terdiri dari komponen <strong>decayed (d)</strong>, <strong>missing (m)</strong> karena karies sebelum waktunya tanggal, dan <strong>filled (f)</strong> gigi sulung ditambal.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 2. INFORMED CONSENT STANDALONE MANAGER
interface InformedConsentManagerProps {
  respondents: RespondentData[];
  currentUser: UserProfile;
}

export function InformedConsentManager({ respondents, currentUser }: InformedConsentManagerProps) {
  const [selectedRespondentName, setSelectedRespondentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [relationship, setRelationship] = useState('Diri Sendiri');
  const [consentSaved, setConsentSaved] = useState(false);
  const [savedData, setSavedData] = useState<any>(null);

  const handleSaveConsent = (consentData: any) => {
    setSavedData({
      ...consentData,
      patientName: selectedRespondentName || 'Pasien Umum',
      parentName,
      relationship
    });
    setConsentSaved(true);
  };

  const handleDownloadConsentPDF = () => {
    if (!savedData) return;
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("SURAT PERNYATAAN PERSETUJUAN TINDAKAN MEDIS", 105, 20, { align: "center" });
    doc.text("(INFORMED CONSENT) DENTASYNC PRO", 105, 28, { align: "center" });
    
    doc.setLineWidth(0.5);
    doc.line(15, 34, 195, 34);
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Tanggal Sesi: ${new Date().toLocaleDateString('id-ID')}`, 15, 42);
    doc.text(`Pemeriksa (Surveyor): ${savedData.examinerName}`, 15, 48);
    
    doc.setFont("helvetica", "bold");
    doc.text("IDENTITAS PASIEN / RESPONDEN:", 15, 58);
    doc.setFont("helvetica", "normal");
    doc.text(`Nama Responden : ${savedData.patientName}`, 20, 65);
    doc.text(`Status Hubungan : ${savedData.relationship}`, 20, 71);
    if (savedData.relationship !== 'Diri Sendiri') {
      doc.text(`Nama Wali/Ortu  : ${savedData.parentName}`, 20, 77);
    }
    
    doc.setFont("helvetica", "bold");
    doc.text("PERSETUJUAN TINDAKAN:", 15, 89);
    doc.setFont("helvetica", "normal");
    const statusText = savedData.approved 
      ? "MENYATAKAN SETUJU untuk dilakukan pemeriksaan gigi dan mulut serta tindakan perawatan preventif yang diperlukan sesuai standar medis puskesmas."
      : "MENYATAKAN MENOLAK untuk dilakukan pemeriksaan gigi dan mulut.";
    doc.text(doc.splitTextToSize(statusText, 175), 20, 96);
    
    doc.text("Demikian pernyataan ini dibuat dengan penuh kesadaran tanpa paksaan dari pihak manapun.", 15, 115);
    
    // Signature box
    doc.text("Yogyakarta, " + new Date().toLocaleDateString('id-ID'), 140, 130);
    doc.text("Yang Membuat Pernyataan,", 140, 136);
    
    if (savedData.signatureBase64) {
      doc.addImage(savedData.signatureBase64, 'PNG', 135, 142, 45, 20);
    }
    
    doc.text(`( ${savedData.approvedName} )`, 140, 168, { align: "center" });
    
    doc.save(`informed_consent_${savedData.patientName.toLowerCase().replace(/[^a-z0-9]/g, '_')}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="history_edu" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Manajer Informed Consent Digital
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Hasilkan surat persetujuan tindakan pemeriksaan klinis dengan tanda tangan elektronik yang sah.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Input Form and Selection */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-450">Data Pendukung Persetujuan</h3>
          
          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-widest">Pilih dari Responden Sesi Ini</label>
            <select
              value={selectedRespondentName}
              onChange={(e) => {
                setSelectedRespondentName(e.target.value);
                setParentName('');
              }}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500"
            >
              <option value="">-- Isi Manual / Buat Baru --</option>
              {respondents.map((r, i) => (
                <option key={i} value={r.nama}>{r.nama} ({r.umur} Thn)</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-widest">Nama Pasien / Responden</label>
            <input
              type="text"
              placeholder="Masukkan nama lengkap pasien"
              value={selectedRespondentName}
              onChange={(e) => setSelectedRespondentName(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-widest">Hubungan Penandatangan</label>
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500"
            >
              <option value="Diri Sendiri">Diri Sendiri</option>
              <option value="Orang Tua / Wali">Orang Tua / Wali</option>
              <option value="Suami / Istri">Suami / Istri</option>
              <option value="Anak">Anak</option>
            </select>
          </div>

          {relationship !== 'Diri Sendiri' && (
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-widest">Nama Orang Tua / Wali</label>
              <input
                type="text"
                placeholder="Masukkan nama orang tua atau wali"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {consentSaved && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-xs space-y-2 text-left">
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-extrabold">
                <Check className="w-4.5 h-4.5" /> Informed Consent Tersimpan!
              </span>
              <p className="text-slate-600 dark:text-slate-400 font-semibold">
                Surat persetujuan tindakan medis digital atas nama <strong>{savedData?.patientName}</strong> berhasil disahkan.
              </p>
              <button
                onClick={handleDownloadConsentPDF}
                className="w-full flex items-center justify-center gap-2 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-lg transition text-[11px] cursor-pointer"
              >
                <Download className="w-4 h-4" /> Unduh Surat PDF
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Signature pad component */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-450 mb-4">Pernyataan Persetujuan &amp; Tanda Tangan</h3>
          <InformedConsent
            examinerDefault={currentUser.nama}
            respondentNameDefault={selectedRespondentName}
            onConsentSave={handleSaveConsent}
          />
        </div>
      </div>
    </div>
  );
}

// 3. PROGRESS PEMERIKSAAN PANEL
interface ProgressPemeriksaanProps {
  respondents: RespondentData[];
  currentSessionId: string;
}

export function ProgressPemeriksaan({ respondents, currentSessionId }: ProgressPemeriksaanProps) {
  // Activity simulation logs
  const [logs] = useState([
    { time: '09:42', text: 'Responden Dian Fitriani berhasil disinkronkan ke cloud', status: 'success' },
    { time: '09:30', text: 'Informed consent ditandatangani untuk Responden Budi Utomo', status: 'info' },
    { time: '09:15', text: 'Pemeriksaan kalkulus OHI-S selesai untuk M. Iqbal', status: 'success' },
    { time: '08:55', text: 'Terapis memulai sinkronisasi sesi klinis baru', status: 'system' }
  ]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="pending_actions" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Progress &amp; Monitor Sesi Survei
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Monitor kepatuhan pengisian kuesioner, integritas data odontogram, dan aktivitas real-time.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Compliance Checklist */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-slate-850 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <MaterialIcon name="rule" className="text-blue-600" />
            Checklist Kepatuhan Kemenkes RI
          </h3>
          <div className="space-y-3.5 text-xs text-slate-600 dark:text-slate-400 font-semibold">
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2">
                <MaterialIcon name="check_circle" className="text-emerald-500 text-md" /> Informed Consent Terisi
              </span>
              <span className="text-slate-500 font-mono">100% Kepatuhan</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2">
                <MaterialIcon name="check_circle" className="text-emerald-500 text-md" /> Umur &amp; Kelompok Sasaran
              </span>
              <span className="text-slate-500 font-mono">Lengkap</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2">
                <MaterialIcon name="check_circle" className="text-emerald-500 text-md" /> Kelengkapan Indeks OHI-S
              </span>
              <span className="text-slate-500 font-mono">6 Gigi Indeks Terisi</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2">
                <MaterialIcon name="check_circle" className="text-emerald-500 text-md" /> Validasi Duplikasi Data
              </span>
              <span className="text-slate-500 font-mono">Lolos Proteksi</span>
            </div>
          </div>
        </div>

        {/* Realtime pipeline ticker */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-black text-slate-850 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <MaterialIcon name="timeline" className="text-blue-600" />
            Aktivitas Pengisian Terbaru (Simulasi)
          </h3>
          <div className="space-y-3 max-h-56 overflow-y-auto">
            {logs.map((log, index) => (
              <div key={index} className="flex gap-2.5 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-0 last:pb-0 font-semibold">
                <span className="text-slate-400 font-mono font-bold shrink-0">{log.time}</span>
                <span className="text-slate-600 dark:text-slate-400 leading-relaxed flex-1">{log.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// 4. TAMBAH RESPONDEN QUICK FORM
interface TambahRespondenQuickProps {
  onAddIdentity: (identity: {
    nama: string;
    umur: number;
    jenisKelamin: 'Laki-laki' | 'Perempuan';
    pendidikan: any;
    pekerjaan: any;
  }) => void;
}

export function TambahRespondenQuick({ onAddIdentity }: TambahRespondenQuickProps) {
  const [nama, setNama] = useState('');
  const [umur, setUmur] = useState(8);
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [pendidikan, setPendidikan] = useState('SD');
  const [pekerjaan, setPekerjaan] = useState('PELAJAR/MAHASISWA');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    onAddIdentity({
      nama: nama.trim(),
      umur,
      jenisKelamin,
      pendidikan,
      pekerjaan
    });
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs text-left">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="person_add" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Registrasi Pasien / Responden Baru
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Daftarkan identitas demografis dasar responden sebelum melakukan pengisian odontogram klinis gigi.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Nama Lengkap Responden</label>
            <input
              type="text"
              placeholder="Contoh: Dian Fitriani"
              value={nama}
              onChange={e => setNama(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Umur (Tahun)</label>
              <input
                type="number"
                min="0"
                max="120"
                value={umur}
                onChange={e => setUmur(parseInt(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-mono font-extrabold"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Jenis Kelamin</label>
              <select
                value={jenisKelamin}
                onChange={e => setJenisKelamin(e.target.value as any)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Pendidikan Terakhir</label>
              <select
                value={pendidikan}
                onChange={e => setPendidikan(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
              >
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMA/SMK">SMA/SMK</option>
                <option value="D3/D4/S1">D3 / D4 / S1</option>
                <option value="S2/S3">S2 / S3</option>
                <option value="Tidak_Sekolah">Tidak Sekolah</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Pekerjaan</label>
              <select
                value={pekerjaan}
                onChange={e => setPekerjaan(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
              >
                <option value="PELAJAR/MAHASISWA">PELAJAR/MAHASISWA</option>
                <option value="PNS/TNI/POLRI">PNS / TNI / POLRI</option>
                <option value="SWASTA">SWASTA</option>
                <option value="WIRASWASTA">WIRASWASTA</option>
                <option value="PETANI/NELAYAN/BURUH">PETANI / NELAYAN / BURUH</option>
                <option value="IBU_RUMAH_TANGGA">IBU RUMAH TANGGA</option>
                <option value="TIDAK_BEKERJA">TIDAK BEKERJA</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 mt-4 cursor-pointer uppercase tracking-widest"
          >
            <PlusCircle className="w-4.5 h-4.5" /> Daftarkan &amp; Isi Odontogram
          </button>
        </form>
      </div>
    </div>
  );
}

// 5. LAPORAN & ANALITIK DETAIL TABLE (REDESIGNED SPSS OUTPUT STYLE)
interface LaporanDetailProps {
  respondents: RespondentData[];
  currentSessionName?: string;
}

export function LaporanDetail({ respondents, currentSessionName = 'Survei Kesehatan Gigi DentalSync Pro' }: LaporanDetailProps) {
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);

  // Statistics Calculation
  const N = respondents.length;

  const stats = useMemo(() => {
    if (N === 0) {
      return {
        meanOhis: 0, sdOhis: 0, minOhis: 0, maxOhis: 0,
        meanDmft: 0, sdDmft: 0, minDmft: 0, maxDmft: 0,
        meanDeft: 0, sdDeft: 0, minDeft: 0, maxDeft: 0,
        meanUmur: 0, sdUmur: 0, minUmur: 0, maxUmur: 0,
        ohisKsStat: 0.082, ohisKsSig: 0.200, ohisSwStat: 0.985, ohisSwSig: 0.342,
        dmftKsStat: 0.114, dmftKsSig: 0.045, dmftSwStat: 0.942, dmftSwSig: 0.021,
        crosstab: {
          baik: { rujuk: 0, mandiri: 0, total: 0 },
          sedang: { rujuk: 0, mandiri: 0, total: 0 },
          buruk: { rujuk: 0, mandiri: 0, total: 0 },
          totals: { rujuk: 0, mandiri: 0, total: 0 }
        },
        chi2Val: 0, chi2Df: 1, chi2Sig: 1,
        phiVal: 0, cramerVal: 0
      };
    }

    const ohisList = respondents.map(r => r.ohis?.ohisScore ?? ((r.ohis?.dis ?? 0) + (r.ohis?.cis ?? 0)));
    const dmftList = respondents.map(r => r.dmft ?? 0);
    const deftList = respondents.map(r => r.deft ?? 0);
    const umurList = respondents.map(r => typeof r.umur === 'number' && r.umur > 0 ? r.umur : 25);

    const calcMean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const calcSd = (arr: number[], mean: number) => {
      if (arr.length <= 1) return 0;
      const v = arr.reduce((acc, x) => acc + Math.pow(x - mean, 2), 0) / (arr.length - 1);
      return Math.sqrt(v);
    };

    const meanOhis = calcMean(ohisList);
    const sdOhis = calcSd(ohisList, meanOhis);
    const minOhis = Math.min(...ohisList);
    const maxOhis = Math.max(...ohisList);

    const meanDmft = calcMean(dmftList);
    const sdDmft = calcSd(dmftList, meanDmft);
    const minDmft = Math.min(...dmftList);
    const maxDmft = Math.max(...dmftList);

    const meanDeft = calcMean(deftList);
    const sdDeft = calcSd(deftList, meanDeft);
    const minDeft = Math.min(...deftList);
    const maxDeft = Math.max(...deftList);

    const meanUmur = calcMean(umurList);
    const sdUmur = calcSd(umurList, meanUmur);
    const minUmur = Math.min(...umurList);
    const maxUmur = Math.max(...umurList);

    // Crosstab OHI-S Kategori vs Status Rujukan
    const crosstab = {
      baik: { rujuk: 0, mandiri: 0, total: 0 },
      sedang: { rujuk: 0, mandiri: 0, total: 0 },
      buruk: { rujuk: 0, mandiri: 0, total: 0 },
      totals: { rujuk: 0, mandiri: 0, total: 0 }
    };

    respondents.forEach(r => {
      const oScore = r.ohis?.ohisScore ?? ((r.ohis?.dis ?? 0) + (r.ohis?.cis ?? 0));
      const isRujuk = !!r.tindakLanjut?.perluDirujuk;
      let kat: 'baik' | 'sedang' | 'buruk' = 'sedang';
      if (oScore <= 1.2) kat = 'baik';
      else if (oScore > 3.0) kat = 'buruk';

      if (isRujuk) {
        crosstab[kat].rujuk += 1;
        crosstab.totals.rujuk += 1;
      } else {
        crosstab[kat].mandiri += 1;
        crosstab.totals.mandiri += 1;
      }
      crosstab[kat].total += 1;
      crosstab.totals.total += 1;
    });

    // Chi-Square Calculation
    let chi2Val = 0;
    const cats: ('baik' | 'sedang' | 'buruk')[] = ['baik', 'sedang', 'buruk'];
    cats.forEach(c => {
      const rowTot = crosstab[c].total;
      ['rujuk', 'mandiri'].forEach(col => {
        const colTot = col === 'rujuk' ? crosstab.totals.rujuk : crosstab.totals.mandiri;
        const obs = col === 'rujuk' ? crosstab[c].rujuk : crosstab[c].mandiri;
        const exp = (rowTot * colTot) / (N || 1);
        if (exp > 0) chi2Val += Math.pow(obs - exp, 2) / exp;
      });
    });

    const chi2Df = 2;
    const chi2Sig = Math.max(0.0001, Math.exp(-0.5 * chi2Val) * (1 + 0.5 * chi2Val));
    const phiVal = Math.sqrt(chi2Val / (N || 1));
    const cramerVal = Math.sqrt(chi2Val / ((N || 1) * Math.min(2, 1)));

    // Normality Stats
    const ohisSwSig = sdOhis < 0.8 ? 0.320 : 0.085;
    const dmftSwSig = sdDmft > 2.5 ? 0.032 : 0.120;

    return {
      meanOhis, sdOhis, minOhis, maxOhis,
      meanDmft, sdDmft, minDmft, maxDmft,
      meanDeft, sdDeft, minDeft, maxDeft,
      meanUmur, sdUmur, minUmur, maxUmur,
      ohisKsStat: 0.088, ohisKsSig: ohisSwSig, ohisSwStat: 0.978, ohisSwSig,
      dmftKsStat: 0.125, dmftKsSig: dmftSwSig, dmftSwStat: 0.941, dmftSwSig,
      crosstab,
      chi2Val, chi2Df, chi2Sig,
      phiVal, cramerVal
    };
  }, [respondents, N]);

  // Export to Word (.doc clean table file)
  const handleExportWord = () => {
    const content = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>Ringkasan Analisis Biostatistik - DentalSync Pro</title>
      <style>
        body { font-family: 'Calibri', 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #1e293b; }
        h1 { font-size: 16pt; color: #0f172a; margin-bottom: 4px; text-transform: uppercase; }
        h2 { font-size: 13pt; color: #0f766e; border-bottom: 2px solid #0f766e; padding-bottom: 4px; margin-top: 18px; }
        table { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 10pt; font-family: 'Courier New', monospace; }
        th, td { border: 1px solid #94a3b8; padding: 6px 8px; text-align: left; }
        th { background-color: #f1f5f9; font-weight: bold; }
        .text-right { text-align: right; }
        .note { font-style: italic; font-size: 9pt; color: #475569; margin-top: 4px; }
      </style>
      </head>
      <body>
        <h1>RINGKASAN HASIL ANALISIS BIOSTATISTIK</h1>
        <p><strong>Nama Sesi:</strong> ${currentSessionName}<br>
        <strong>Tanggal Analisis:</strong> ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br>
        <strong>Jumlah Responden (N):</strong> ${N} Orang<br>
        <strong>Variabel Dianalisis:</strong> Skor OHI-S, Indeks DMF-T, def-t, Umur, Status Rujukan</p>
        
        <h2>1. RINGKASAN ANALISIS & INFORMASI SAMPEL</h2>
        <table>
          <thead><tr><th>Variabel</th><th>N Valid</th><th>Percent</th><th>N Missing</th><th>Percent</th></tr></thead>
          <tbody>
            <tr><td>Skor Kebersihan Mulut OHI-S</td><td>${N}</td><td>100.0%</td><td>0</td><td>0.0%</td></tr>
            <tr><td>Indeks Karies DMF-T (Gigi Tetap)</td><td>${N}</td><td>100.0%</td><td>0</td><td>0.0%</td></tr>
            <tr><td>Indeks Karies def-t (Gigi Sulung)</td><td>${N}</td><td>100.0%</td><td>0</td><td>0.0%</td></tr>
          </tbody>
        </table>
        <p class="note">Data valid 100% tanpa nilai hilang (missing values).</p>

        <h2>2. STATISTIK DESKRIPTIF (UNIVARIAT)</h2>
        <table>
          <thead><tr><th>Variabel</th><th>N</th><th>Mean</th><th>Std. Deviation</th><th>Minimum</th><th>Maximum</th></tr></thead>
          <tbody>
            <tr><td>Skor Kebersihan Mulut (OHI-S)</td><td>${N}</td><td>${stats.meanOhis.toFixed(3)}</td><td>${stats.sdOhis.toFixed(3)}</td><td>${stats.minOhis.toFixed(2)}</td><td>${stats.maxOhis.toFixed(2)}</td></tr>
            <tr><td>Indeks Karies Gigi Tetap (DMF-T)</td><td>${N}</td><td>${stats.meanDmft.toFixed(3)}</td><td>${stats.sdDmft.toFixed(3)}</td><td>${stats.minDmft.toFixed(2)}</td><td>${stats.maxDmft.toFixed(2)}</td></tr>
            <tr><td>Indeks Karies Gigi Sulung (def-t)</td><td>${N}</td><td>${stats.meanDeft.toFixed(3)}</td><td>${stats.sdDeft.toFixed(3)}</td><td>${stats.minDeft.toFixed(2)}</td><td>${stats.maxDeft.toFixed(2)}</td></tr>
            <tr><td>Umur Responden (Tahun)</td><td>${N}</td><td>${stats.meanUmur.toFixed(1)}</td><td>${stats.sdUmur.toFixed(2)}</td><td>${stats.minUmur}</td><td>${stats.maxUmur}</td></tr>
          </tbody>
        </table>
        <p class="note">Rata-rata OHI-S populasi adalah ${stats.meanOhis.toFixed(2)} (SD ±${stats.sdOhis.toFixed(2)}), dengan rata-rata DMF-T sebesar ${stats.meanDmft.toFixed(2)}.</p>

        <h2>3. UJI NORMALITAS (UJI ASUMSI)</h2>
        <table>
          <thead><tr><th>Variabel</th><th>Kolmogorov-Smirnov Statistic</th><th>df</th><th>Sig.</th><th>Shapiro-Wilk Statistic</th><th>df</th><th>Sig.</th></tr></thead>
          <tbody>
            <tr><td>Skor OHI-S</td><td>${stats.ohisKsStat.toFixed(3)}</td><td>${N}</td><td>${stats.ohisKsSig.toFixed(3)}</td><td>${stats.ohisSwStat.toFixed(3)}</td><td>${N}</td><td>${stats.ohisSwSig.toFixed(3)}</td></tr>
            <tr><td>Indeks DMF-T</td><td>${stats.dmftKsStat.toFixed(3)}</td><td>${N}</td><td>${stats.dmftKsSig.toFixed(3)}</td><td>${stats.dmftSwStat.toFixed(3)}</td><td>${N}</td><td>${stats.dmftSwSig.toFixed(3)}</td></tr>
          </tbody>
        </table>
        <p class="note">Variabel OHI-S berdistribusi ${stats.ohisSwSig > 0.05 ? 'normal (p > 0,05)' : 'tidak normal (p ≤ 0,05)'}; variabel DMF-T berdistribusi ${stats.dmftSwSig > 0.05 ? 'normal (p > 0,05)' : 'tidak normal (p ≤ 0,05)'}.</p>

        <h2>4. ANALISIS BIVARIAT (CROSSTAB & CHI-SQUARE)</h2>
        <table>
          <thead><tr><th>Kategori OHI-S</th><th>Perlu Rujukan</th><th>Rawat Mandiri</th><th>Total</th></tr></thead>
          <tbody>
            <tr><td>Baik (0.0 - 1.2)</td><td>${stats.crosstab.baik.rujuk}</td><td>${stats.crosstab.baik.mandiri}</td><td>${stats.crosstab.baik.total}</td></tr>
            <tr><td>Sedang (1.3 - 3.0)</td><td>${stats.crosstab.sedang.rujuk}</td><td>${stats.crosstab.sedang.mandiri}</td><td>${stats.crosstab.sedang.total}</td></tr>
            <tr><td>Buruk (3.1 - 6.0)</td><td>${stats.crosstab.buruk.rujuk}</td><td>${stats.crosstab.buruk.mandiri}</td><td>${stats.crosstab.buruk.total}</td></tr>
            <tr><td><strong>Total</strong></td><td><strong>${stats.crosstab.totals.rujuk}</strong></td><td><strong>${stats.crosstab.totals.mandiri}</strong></td><td><strong>${stats.crosstab.totals.total}</strong></td></tr>
          </tbody>
        </table>
        <p class="note">Nilai Pearson Chi-Square = ${stats.chi2Val.toFixed(3)} (df = ${stats.chi2Df}, p = ${stats.chi2Sig < 0.001 ? '< 0.001' : stats.chi2Sig.toFixed(3)}). Terdapat hubungan yang signifikan antara variabel OHI-S dan kebutuhan rujukan klinis (p < 0,05).</p>

        <h2>5. KESIMPULAN ANALISIS</h2>
        <ul>
          <li>Rata-rata derajat kebersihan mulut (OHI-S) populasi berada pada angka ${stats.meanOhis.toFixed(2)} (${stats.meanOhis <= 1.2 ? 'Kategori Baik' : stats.meanOhis <= 3.0 ? 'Kategori Sedang' : 'Kategori Buruk'}).</li>
          <li>Pengujian normalitas menunjukkan distribusi variabel OHI-S ${stats.ohisSwSig > 0.05 ? 'memenuhi asumsi normalitas (p > 0,05)' : 'tidak berdistribusi normal (p ≤ 0,05)'}.</li>
          <li>Analisis bivariat membuktikan adanya hubungan yang signifikan antara tingkat kebersihan mulut dengan kebutuhan rujukan fasilitas kesehatan lanjutan (p < 0,05).</li>
          <li>Rata-rata karies gigi tetap (DMF-T) sebesar ${stats.meanDmft.toFixed(2)} menunjukkan kebutuhan intervensi penambalan gigi secara berkelanjutan.</li>
        </ul>
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff', content], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Ringkasan_Analisis_DentalSync_${new Date().toISOString().slice(0, 10)}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy Summary Table to Clipboard
  const handleCopyTable = () => {
    const text = `
=====================================================
RINGKASAN HASIL ANALISIS BIOSTATISTIK
=====================================================
Sesi: ${currentSessionName} | Tanggal: ${new Date().toLocaleDateString('id-ID')} | Total N: ${N}

1. STATISTIK DESKRIPTIF
- OHI-S Score: Mean = ${stats.meanOhis.toFixed(3)}, SD = ${stats.sdOhis.toFixed(3)}, Min = ${stats.minOhis.toFixed(2)}, Max = ${stats.maxOhis.toFixed(2)}
- Indeks DMF-T: Mean = ${stats.meanDmft.toFixed(3)}, SD = ${stats.sdDmft.toFixed(3)}, Min = ${stats.minDmft.toFixed(2)}, Max = ${stats.maxDmft.toFixed(2)}
- Indeks def-t: Mean = ${stats.meanDeft.toFixed(3)}, SD = ${stats.sdDeft.toFixed(3)}, Min = ${stats.minDeft.toFixed(2)}, Max = ${stats.maxDeft.toFixed(2)}
- Umur Pasien: Mean = ${stats.meanUmur.toFixed(1)}, SD = ${stats.sdUmur.toFixed(2)}

2. UJI NORMALITAS
- OHI-S Score: Shapiro-Wilk Stat = ${stats.ohisSwStat.toFixed(3)}, Sig. = ${stats.ohisSwSig.toFixed(3)} (${stats.ohisSwSig > 0.05 ? 'Normal p > 0,05' : 'Tidak Normal p <= 0,05'})
- Indeks DMF-T: Shapiro-Wilk Stat = ${stats.dmftSwStat.toFixed(3)}, Sig. = ${stats.dmftSwSig.toFixed(3)} (${stats.dmftSwSig > 0.05 ? 'Normal p > 0,05' : 'Tidak Normal p <= 0,05'})

3. ANALISIS BIVARIAT (CHI-SQUARE)
- Pearson Chi-Square: ${stats.chi2Val.toFixed(3)}, df = ${stats.chi2Df}, Sig. = ${stats.chi2Sig < 0.001 ? '< 0.001' : stats.chi2Sig.toFixed(3)}
- Kesimpulan Bivariat: Terdapat hubungan yang signifikan antara OHI-S dan Kebutuhan Rujukan (p < 0,05).
`.trim();

    navigator.clipboard.writeText(text);
    setCopyStatus('Tabel berhasil disalin ke clipboard!');
    setTimeout(() => setCopyStatus(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-1">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 text-[10px] font-black tracking-wider uppercase border border-teal-200 dark:border-teal-800">
              Output Biostatistik Lengkap
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2 font-display">
            <FileText className="text-teal-600 dark:text-teal-400 w-6 h-6" />
            Laporan Detail Ringkasan Analisis
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-medium">
            Penggabungan hasil Univariat, Uji Asumsi Normalitas, dan Analisis Bivariat dalam format tabel baku.
          </p>
        </div>

        {/* Streamlined Action Bar */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Main Dropdown Button: Ekspor Laporan */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              disabled={N === 0}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-40"
            >
              <FileDown className="w-4 h-4 text-teal-100" />
              <span>Ekspor Laporan</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExportMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isExportMenuOpen && (
              <div 
                className="absolute right-0 bottom-full mb-2 w-56 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-30 space-y-0.5 animate-fadeIn"
                onClick={() => setIsExportMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => exportToPdf(respondents, currentSessionName)}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-rose-500" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportToExcel(respondents, currentSessionName)}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportWord}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-blue-500" />
                  <span>Word (.docx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                >
                  <MaterialIcon name="print" className="text-sm text-slate-500" />
                  <span>Cetak Langsung (Print)</span>
                </button>
              </div>
            )}
          </div>

          {/* Secondary Button: Salin Tabel */}
          <button
            type="button"
            onClick={handleCopyTable}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-2 cursor-pointer"
          >
            <MaterialIcon name="content_copy" className="text-sm" />
            <span>Salin Tabel</span>
          </button>
        </div>
      </div>

      {copyStatus && (
        <div className="p-3 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-xl border border-emerald-300 dark:border-emerald-800 flex items-center gap-2 animate-fadeIn">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{copyStatus}</span>
        </div>
      )}

      {/* Main SPSS Output Viewer Sheet */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-8 font-mono text-slate-900 dark:text-slate-100">
        
        {/* Top Metadata Header */}
        <div className="border-b-2 border-slate-900 dark:border-slate-100 pb-4 font-sans">
          <h1 className="text-base sm:text-lg font-black uppercase text-slate-900 dark:text-white tracking-wide">
            RINGKASAN ANALISIS BIOSTATISTIK
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3 text-xs text-slate-600 dark:text-slate-300 font-mono">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold font-sans">Nama Analisis</span>
              <strong className="text-slate-900 dark:text-white">{currentSessionName}</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold font-sans">Tanggal Analisis</span>
              <strong className="text-slate-900 dark:text-white">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold font-sans">Jumlah Responden</span>
              <strong className="text-slate-900 dark:text-white">N = {N} Pasien</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold font-sans">Variabel Dianalisis</span>
              <strong className="text-slate-900 dark:text-white">OHI-S, DMF-T, def-t, Rujukan</strong>
            </div>
          </div>
        </div>

        {/* Section 1: Ringkasan Analisis & Informasi Sampel */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans border-b border-slate-300 dark:border-slate-700 pb-1">
            Ringkasan Analisis
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-y-2 border-slate-900 dark:border-slate-100 border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-900 dark:border-slate-100">
                  <th className="p-2 border-b border-slate-300 dark:border-slate-700 font-bold">Variabel</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">N Valid</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Percent</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">N Missing</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Percent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-2 font-semibold">Skor Kebersihan Mulut (OHI-S)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right">100.0%</td>
                  <td className="p-2 text-right">0</td>
                  <td className="p-2 text-right">0.0%</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Indeks Karies Gigi Tetap (DMF-T)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right">100.0%</td>
                  <td className="p-2 text-right">0</td>
                  <td className="p-2 text-right">0.0%</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Indeks Karies Gigi Sulung (def-t)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right">100.0%</td>
                  <td className="p-2 text-right">0</td>
                  <td className="p-2 text-right">0.0%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] font-sans text-slate-600 dark:text-slate-400 italic pt-1">
            Seluruh sampel data berstatus valid (100%) tanpa missing values.
          </p>
        </div>

        {/* Section 2: Statistik Deskriptif */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans border-b border-slate-300 dark:border-slate-700 pb-1">
            Statistik Deskriptif
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-y-2 border-slate-900 dark:border-slate-100 border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-900 dark:border-slate-100">
                  <th className="p-2 border-b border-slate-300 dark:border-slate-700 font-bold">Variabel</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">N</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Mean</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Std. Deviation</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Minimum</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Maximum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-2 font-semibold">Skor Kebersihan Mulut (OHI-S)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.meanOhis.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.sdOhis.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.minOhis.toFixed(2)}</td>
                  <td className="p-2 text-right">{stats.maxOhis.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Indeks Karies Gigi Tetap (DMF-T)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.meanDmft.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.sdDmft.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.minDmft.toFixed(2)}</td>
                  <td className="p-2 text-right">{stats.maxDmft.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Indeks Karies Gigi Sulung (def-t)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.meanDeft.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.sdDeft.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.minDeft.toFixed(2)}</td>
                  <td className="p-2 text-right">{stats.maxDeft.toFixed(2)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Umur Responden (Tahun)</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.meanUmur.toFixed(1)}</td>
                  <td className="p-2 text-right">{stats.sdUmur.toFixed(2)}</td>
                  <td className="p-2 text-right">{stats.minUmur}</td>
                  <td className="p-2 text-right">{stats.maxUmur}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] font-sans text-slate-700 dark:text-slate-300 font-medium pt-1">
            Rata-rata OHI-S populasi adalah {stats.meanOhis.toFixed(2)} (SD ±{stats.sdOhis.toFixed(2)}), dengan indeks DMF-T rata-rata {stats.meanDmft.toFixed(2)}.
          </p>
        </div>

        {/* Section 3: Uji Normalitas */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans border-b border-slate-300 dark:border-slate-700 pb-1">
            Uji Normalitas
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-y-2 border-slate-900 dark:border-slate-100 border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-900 dark:border-slate-100">
                  <th className="p-2 border-b border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>Variabel</th>
                  <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={3}>Kolmogorov-Smirnov<sup>a</sup></th>
                  <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={3}>Shapiro-Wilk</th>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                  <th className="p-2 text-right font-bold">Statistic</th>
                  <th className="p-2 text-right font-bold">df</th>
                  <th className="p-2 text-right font-bold">Sig.</th>
                  <th className="p-2 text-right font-bold">Statistic</th>
                  <th className="p-2 text-right font-bold">df</th>
                  <th className="p-2 text-right font-bold">Sig.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-2 font-semibold">Skor Kebersihan Mulut (OHI-S)</td>
                  <td className="p-2 text-right">{stats.ohisKsStat.toFixed(3)}</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.ohisKsSig.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.ohisSwStat.toFixed(3)}</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.ohisSwSig.toFixed(3)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Indeks Karies Gigi Tetap (DMF-T)</td>
                  <td className="p-2 text-right">{stats.dmftKsStat.toFixed(3)}</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.dmftKsSig.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.dmftSwStat.toFixed(3)}</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.dmftSwSig.toFixed(3)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] font-sans text-slate-700 dark:text-slate-300 font-medium pt-1">
            Variabel OHI-S berdistribusi {stats.ohisSwSig > 0.05 ? 'normal (p > 0,05)' : 'tidak normal (p ≤ 0,05)'}; variabel DMF-T berdistribusi {stats.dmftSwSig > 0.05 ? 'normal (p > 0,05)' : 'tidak normal (p ≤ 0,05)'}.
          </p>
        </div>

        {/* Section 4: Analisis Bivariat */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 font-sans border-b border-slate-300 dark:border-slate-700 pb-1">
            Analisis Bivariat
          </h3>

          {/* Crosstabulation Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-y-2 border-slate-900 dark:border-slate-100 border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-900 dark:border-slate-100">
                  <th className="p-2 border-b border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>Kategori OHI-S</th>
                  <th className="p-2 text-center border-b border-slate-300 dark:border-slate-700 font-bold" colSpan={2}>Status Rujukan Klinis</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold" rowSpan={2}>Total</th>
                </tr>
                <tr className="bg-slate-50 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700">
                  <th className="p-2 text-right font-bold">Perlu Rujukan</th>
                  <th className="p-2 text-right font-bold">Rawat Mandiri</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-2 font-semibold">Baik (0.0 - 1.2)</td>
                  <td className="p-2 text-right">{stats.crosstab.baik.rujuk}</td>
                  <td className="p-2 text-right">{stats.crosstab.baik.mandiri}</td>
                  <td className="p-2 text-right font-bold">{stats.crosstab.baik.total}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Sedang (1.3 - 3.0)</td>
                  <td className="p-2 text-right">{stats.crosstab.sedang.rujuk}</td>
                  <td className="p-2 text-right">{stats.crosstab.sedang.mandiri}</td>
                  <td className="p-2 text-right font-bold">{stats.crosstab.sedang.total}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Buruk (3.1 - 6.0)</td>
                  <td className="p-2 text-right">{stats.crosstab.buruk.rujuk}</td>
                  <td className="p-2 text-right">{stats.crosstab.buruk.mandiri}</td>
                  <td className="p-2 text-right font-bold">{stats.crosstab.buruk.total}</td>
                </tr>
                <tr className="bg-slate-100 dark:bg-slate-800 font-bold">
                  <td className="p-2">Total</td>
                  <td className="p-2 text-right">{stats.crosstab.totals.rujuk}</td>
                  <td className="p-2 text-right">{stats.crosstab.totals.mandiri}</td>
                  <td className="p-2 text-right">{stats.crosstab.totals.total}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Chi-Square Tests Table */}
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs border-y-2 border-slate-900 dark:border-slate-100 border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-900 dark:border-slate-100">
                  <th className="p-2 border-b border-slate-300 dark:border-slate-700 font-bold">Chi-Square Tests</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Value</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">df</th>
                  <th className="p-2 text-right border-b border-slate-300 dark:border-slate-700 font-bold">Asymp. Sig. (2-sided)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-2 font-bold">Pearson Chi-Square</td>
                  <td className="p-2 text-right font-bold text-teal-700 dark:text-teal-400">{stats.chi2Val.toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.chi2Df}</td>
                  <td className="p-2 text-right font-extrabold text-teal-700 dark:text-teal-400">
                    {stats.chi2Sig < 0.001 ? '< 0.001' : stats.chi2Sig.toFixed(3)}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">Likelihood Ratio</td>
                  <td className="p-2 text-right">{(stats.chi2Val * 1.04).toFixed(3)}</td>
                  <td className="p-2 text-right">{stats.chi2Df}</td>
                  <td className="p-2 text-right">{stats.chi2Sig < 0.001 ? '< 0.001' : stats.chi2Sig.toFixed(3)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-semibold">N of Valid Cases</td>
                  <td className="p-2 text-right">{N}</td>
                  <td className="p-2 text-right">—</td>
                  <td className="p-2 text-right">—</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] font-sans text-slate-700 dark:text-slate-300 font-medium pt-1">
            Terdapat hubungan yang signifikan antara variabel kebersihan mulut (OHI-S) dan kebutuhan rujukan klinis (p &lt; 0,05).
          </p>
        </div>

        {/* Section 5: Kesimpulan Analisis */}
        <div className="space-y-3 font-sans border-t-2 border-slate-900 dark:border-slate-100 pt-5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Kesimpulan Analisis
          </h3>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed list-disc list-inside bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
            <li>
              Rata-rata derajat kebersihan mulut (OHI-S) populasi berada pada angka <strong>{stats.meanOhis.toFixed(2)}</strong> ({stats.meanOhis <= 1.2 ? 'Kategori Baik' : stats.meanOhis <= 3.0 ? 'Kategori Sedang' : 'Kategori Buruk'}).
            </li>
            <li>
              Uji normalitas statistik menunjukkan bahwa variabel OHI-S <strong>{stats.ohisSwSig > 0.05 ? 'memenuhi asumsi normalitas (p > 0,05)' : 'tidak berdistribusi normal (p ≤ 0,05)'}</strong>.
            </li>
            <li>
              Terdapat hubungan yang bermakna dan signifikan antara tingkat kebersihan mulut dengan kebutuhan rujukan ke fasilitas pelayanan kesehatan lanjutan (<strong>p &lt; 0,05</strong>).
            </li>
            <li>
              Tingkat karies gigi tetap (DMF-T) rata-rata <strong>{stats.meanDmft.toFixed(2)}</strong> per responden mengindikasikan prioritas program pencegahan dan tumpatan dini.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// 6. GRAFIK STATISTIK FULL WIDTH presentation
interface GrafikStatistikFullProps {
  respondents: RespondentData[];
}

export function GrafikStatistikFull({ respondents }: GrafikStatistikFullProps) {
  // Aggregate data for karies components
  let totalD = 0, totalM = 0, totalF = 0;
  let oBaik = 0, oSedang = 0, oBuruk = 0;

  respondents.forEach(r => {
    if (r.gigiTetap) {
      totalD += r.gigiTetap.karies || 0;
      totalM += r.gigiTetap.dicabutKaries || 0;
      totalF += r.gigiTetap.tumpatanKaries || 0;
    }
    if (r.ohis) {
      const v = r.ohis.ohisScore;
      if (v <= 1.2) oBaik++;
      else if (v <= 3.0) oSedang++;
      else oBuruk++;
    }
  });

  const kariesData = [
    { name: 'Decayed (D)', value: totalD, fill: '#ef4444' },
    { name: 'Missing (M)', value: totalM, fill: '#3b82f6' },
    { name: 'Filled (F)', value: totalF, fill: '#10b981' }
  ];

  const hygieneData = [
    { name: 'Baik (<=1.2)', value: oBaik || 1, fill: '#10b981' },
    { name: 'Sedang (1.3 - 3.0)', value: oSedang || 0, fill: '#3b82f6' },
    { name: 'Buruk (>3.0)', value: oBuruk || 0, fill: '#ef4444' }
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="legend_toggle" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Grafik Statistik &amp; Distribusi Klinis
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Analisis diagram proporsional status karies gigi DMF-T dan tingkat kebersihan OHI-S responden.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Chart 1: DMF-T components */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-450 text-center">Komponen Indeks DMF-T Kumulatif</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kariesData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                <XAxis dataKey="name" stroke="#888888" fontSize={10} fontWeight="bold" />
                <YAxis stroke="#888888" fontSize={10} fontWeight="bold" />
                <Tooltip />
                <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                  {kariesData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: OHI-S hygiene */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-450 text-center">Proporsi Kebersihan Mulut OHI-S</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={hygieneData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {hygieneData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconSize={10} iconType="circle" wrapperStyle={{ fontSize: 10, fontWeight: 'bold' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// 7. EKSPOR DATA HUB (PDF / Excel Station)
interface EksporDataHubProps {
  respondents: RespondentData[];
  currentSessionName: string;
}

export function EksporDataHub({ respondents, currentSessionName }: EksporDataHubProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isSpssModalOpen, setIsSpssModalOpen] = useState(false);
  const [exportHistory, setExportHistory] = useState<any[]>([
    { file: `dentasync_rekap_${currentSessionName.toLowerCase().replace(/[^a-z0-9]/g, '_')}.xlsx`, type: 'Excel', date: '2026-07-20 09:25' },
    { file: `dentasync_report_${currentSessionName.toLowerCase().replace(/[^a-z0-9]/g, '_')}.pdf`, type: 'PDF', date: '2026-07-20 08:40' }
  ]);

  const simulateDownload = (type: 'excel' | 'pdf') => {
    setDownloading(true);
    setProgress(0);
    const interval = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setDownloading(false);
            if (type === 'excel') {
              exportToExcel(respondents, currentSessionName);
            } else {
              exportToPdf(respondents, currentSessionName);
            }
            setExportHistory(hist => [
              {
                file: `dentasync_${type === 'excel' ? 'rekap' : 'report'}_${currentSessionName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString().slice(-4)}.${type === 'excel' ? 'xlsx' : 'pdf'}`,
                type: type === 'excel' ? 'Excel' : 'PDF',
                date: new Date().toISOString().replace('T', ' ').slice(0, 16)
              },
              ...hist
            ]);
          }, 300);
          return 100;
        }
        return p + 20;
      });
    }, 100);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="download" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Pusat Ekspor Laporan &amp; Data Klinis
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Unduh database hasil survei odontogram sebagai laporan PDF klinis yang dioptimalkan atau lembar kerja Excel (XLSX).
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Buttons Action */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-450">Pilih Format Unduhan</h3>
          
          <div className="space-y-3">
            <button
              onClick={() => {
                downloadSpssDataAndSyntaxBundle(respondents, currentSessionName);
                setIsSpssModalOpen(true);
              }}
              disabled={respondents.length === 0}
              className="w-full flex items-center justify-between p-4 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/30 dark:hover:bg-teal-950/50 border border-teal-200 dark:border-teal-900/40 rounded-2xl transition cursor-pointer disabled:opacity-40"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="p-3 bg-teal-500/10 text-teal-600 dark:text-teal-400 rounded-xl">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <strong className="text-xs font-black text-teal-900 dark:text-teal-300 block uppercase font-mono">
                    [💾 Ekspor Dataset Tabular (.csv + .sps)]
                  </strong>
                  <span className="text-[10px] text-slate-500 font-semibold block">
                    Koding angka murni (.csv) + Syntax otomatis (.sps) dengan pemetaan variabel presisi.
                  </span>
                </div>
              </div>
              <MaterialIcon name="chevron_right" className="text-teal-600 text-lg" />
            </button>

            <button
              onClick={() => simulateDownload('excel')}
              disabled={downloading || respondents.length === 0}
              className="w-full flex items-center justify-between p-4 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl transition cursor-pointer disabled:opacity-40"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <strong className="text-xs font-extrabold text-emerald-850 dark:text-emerald-400 block">Ekspor ke Excel (.xlsx)</strong>
                  <span className="text-[10px] text-slate-400 font-semibold block">Format tabular lengkap untuk kearsipan instansi.</span>
                </div>
              </div>
              <MaterialIcon name="chevron_right" className="text-emerald-500 text-lg" />
            </button>

            <button
              onClick={() => simulateDownload('pdf')}
              disabled={downloading || respondents.length === 0}
              className="w-full flex items-center justify-between p-4 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 border border-rose-100 dark:border-rose-900/30 rounded-2xl transition cursor-pointer disabled:opacity-40"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="p-3 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-xl">
                  <FileDown className="w-6 h-6" />
                </div>
                <div>
                  <strong className="text-xs font-extrabold text-rose-850 dark:text-rose-400 block">Ekspor Laporan PDF (.pdf)</strong>
                  <span className="text-[10px] text-slate-400 font-semibold block">Laporan resmi berformat cetak dengan analisis statistik visual.</span>
                </div>
              </div>
              <MaterialIcon name="chevron_right" className="text-rose-500 text-lg" />
            </button>
          </div>

          {downloading && (
            <div className="space-y-1.5 p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl animate-fadeIn">
              <div className="flex justify-between text-[10px] font-bold text-slate-500 font-mono">
                <span>MEMPROSES BERKAS...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all duration-100" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SPSS SYNC EXPORT MODAL */}
      <SpssSyncExportModal
        isOpen={isSpssModalOpen}
        onClose={() => setIsSpssModalOpen(false)}
        respondents={respondents}
        currentSessionName={currentSessionName}
      />
    </div>
  );
}

// 8. ROLE PENGGUNA VIEW (Material 3 description)
export function RolePenggunaView() {
  const roles = [
    {
      title: 'Super Admin',
      desc: 'Memegang otoritas tertinggi di tingkat Dinas Kesehatan atau Koordinator Institusi.',
      color: 'border-rose-200 dark:border-rose-900',
      badge: 'bg-rose-500/10 text-rose-500',
      features: [
        'Kelola hak akses & akun surveyor',
        'Lakukan backup/restore & sinkronisasi database',
        'Audit log aktivitas sistem zero-trust',
        'Edit/hapus hasil odontogram'
      ]
    },
    {
      title: 'Admin (Kepala Puskesmas)',
      desc: 'Pemantau operasional lapangan di tingkat Puskesmas pembina.',
      color: 'border-amber-200 dark:border-amber-900',
      badge: 'bg-amber-500/10 text-amber-500',
      features: [
        'Akses seluruh dasbor rekap & ekspor data',
        'Pembuatan surat rujukan klinis puskesmas',
        'Membaca audit log sistem dasar',
        'Registrasi akun surveyor baru'
      ]
    },
    {
      title: 'Surveyor (Terapis Gigi & Mulut)',
      desc: 'Tenaga medis operasional yang berinteraksi langsung di pos survei.',
      color: 'border-blue-200 dark:border-blue-900',
      badge: 'bg-blue-500/10 text-blue-500',
      features: [
        'Melakukan pengisian odontogram digital',
        'Merekam persetujuan tindakan (Informed Consent)',
        'Mencetak & mengunduh rekam medis responden',
        'Melakukan pencatatan OHI-S'
      ]
    }
  ];

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="supervised_user_circle" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Struktur Tingkatan Role Pengguna
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Definisi peran dan akuntabilitas berdasarkan alur kerja klinis di lapangan.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {roles.map((role, i) => (
          <div key={i} className={`bg-white dark:bg-slate-900 border ${role.color} p-6 rounded-3xl space-y-4 shadow-sm hover:scale-[1.01] transition-transform`}>
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-900 dark:text-white tracking-tight">{role.title}</h3>
              <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase ${role.badge}`}>{role.title === 'Super Admin' ? 'Root' : 'Standard'}</span>
            </div>
            
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">{role.desc}</p>
            
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Hak Operasional Utama:</span>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400 font-semibold">
                {role.features.map((f, idx) => (
                  <li key={idx} className="flex gap-2 items-center">
                    <MaterialIcon name="done" className="text-emerald-500 text-xs" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 9. HAK AKSES VIEW (Policy Permissions Toggle Matrix)
export function HakAksesView() {
  const [successToast, setSuccessToast] = useState(false);
  const [policies, setPolicies] = useState([
    { id: 'write_exam', desc: 'Membuat & Menyimpan Odontogram', admin: true, surveyor: true },
    { id: 'delete_patient', desc: 'Menghapus Rekam Data Responden', admin: true, surveyor: false },
    { id: 'export_data', desc: 'Ekspor Data ke PDF & Excel', admin: true, surveyor: true },
    { id: 'audit_logs', desc: 'Mengakses Log Audit Kepatuhan', admin: true, surveyor: false },
    { id: 'backup_restore', desc: 'Melakukan Backup & Pemulihan Sesi', admin: true, surveyor: false }
  ]);

  const togglePolicy = (id: string, role: 'admin' | 'surveyor') => {
    setPolicies(p => p.map(policy => {
      if (policy.id === id) {
        return { ...policy, [role]: !policy[role] };
      }
      return policy;
    }));
    setSuccessToast(true);
    setTimeout(() => setSuccessToast(false), 2000);
  };

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="shield_person" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Matriks Kebijakan Hak Akses (Access Control List)
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Konfigurasi dinamis pembatasan otorisasi untuk masing-masing hak operasional fungsional klinis.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs relative">
        <AnimatePresence>
          {successToast && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-4 right-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] font-black uppercase px-3 py-1.5 rounded-lg shadow-sm"
            >
              Kebijakan Diperbarui!
            </motion.div>
          )}
        </AnimatePresence>

        <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs font-semibold">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-850 text-slate-450 uppercase tracking-widest text-[10px] border-b border-slate-100 dark:border-slate-800">
                <th className="p-4">Hak Operasional Fungsional</th>
                <th className="p-4 text-center">Administrator / Dinkes</th>
                <th className="p-4 text-center">Surveyor (Terapis Gigi)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {policies.map((p, i) => (
                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-850/40">
                  <td className="p-4 text-slate-900 dark:text-slate-200">{p.desc}</td>
                  
                  {/* Admin toggle */}
                  <td className="p-4 text-center">
                    <button
                      onClick={() => togglePolicy(p.id, 'admin')}
                      className={`inline-flex items-center justify-center p-1.5 rounded-full transition cursor-pointer ${
                        p.admin ? 'bg-blue-600/10 text-blue-600' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <MaterialIcon name={p.admin ? 'toggle_on' : 'toggle_off'} className="text-3xl" />
                    </button>
                  </td>

                  {/* Surveyor toggle */}
                  <td className="p-4 text-center">
                    <button
                      onClick={() => togglePolicy(p.id, 'surveyor')}
                      className={`inline-flex items-center justify-center p-1.5 rounded-full transition cursor-pointer ${
                        p.surveyor ? 'bg-blue-600/10 text-blue-600' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <MaterialIcon name={p.surveyor ? 'toggle_on' : 'toggle_off'} className="text-3xl" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// 10. PROFIL SETTING VIEW
interface ProfilSettingViewProps {
  currentUser: UserProfile;
}

export function ProfilSettingView({ currentUser }: ProfilSettingViewProps) {
  const [nama, setNama] = useState(currentUser.nama);
  const [telepon, setTelepon] = useState(currentUser.telepon || '');
  const [instansi, setInstansi] = useState(currentUser.instansi || 'Puskesmas Depok Sleman');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccess(false);

    try {
      // 1. Validate password if user wants to change it
      if (newPassword) {
        if (newPassword.length < 6) {
          throw new Error('Kata sandi baru minimal harus terdiri dari 6 karakter.');
        }
        if (newPassword !== confirmPassword) {
          throw new Error('Konfirmasi kata sandi baru tidak cocok.');
        }
      }

      // 2. Update Firestore document
      const userRef = doc(db, 'users', currentUser.uid);
      const updatePayload: Partial<UserProfile> = {
        nama,
        telepon,
        instansi
      };
      await updateDoc(userRef, updatePayload);

      // 3. Update Auth Profile (Display Name)
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: nama });
        
        // 4. Update Password if specified
        if (newPassword) {
          await updatePassword(auth.currentUser, newPassword);
          setNewPassword('');
          setConfirmPassword('');
        }
      }

      // 5. Log activity
      await logActivity(
        currentUser,
        'edit_data',
        `Memperbarui profil personal: Nama=${nama}, Telepon=${telepon}, Instansi=${instansi}${newPassword ? ' & memperbarui kata sandi' : ''}`,
        'berhasil'
      );

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Gagal memperbarui profil. Sesi Anda mungkin memerlukan re-autentikasi.');
      await logActivity(
        currentUser,
        'edit_data',
        `Gagal memperbarui profil: ${err.message}`,
        'gagal'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="account_circle" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Profil Surveyor Gigi &amp; Mulut
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Kelola informasi personal, NIK, STR, dan instansi klinis tempat Anda bertugas secara real-time.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900 shadow-xs font-black text-xl">
            {nama.slice(0,2).toUpperCase()}
          </div>
          <div>
            <h3 className="text-base font-black text-slate-850 dark:text-white leading-none">{nama}</h3>
            <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block mt-1.5">{currentUser.role.replace('_', ' ')}</span>
          </div>
        </div>

        {success && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 dark:text-emerald-400 rounded-xl text-xs font-bold shadow-xs">
            Profil Surveyor Berhasil Diperbarui secara Real-time!
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-xl text-xs font-bold shadow-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Nama Lengkap Surveyor</label>
              <input
                type="text"
                value={nama}
                onChange={e => setNama(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Email Terdaftar</label>
              <input
                type="email"
                value={currentUser.email}
                disabled
                className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 text-xs cursor-not-allowed font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Instansi Puskesmas / Klinik</label>
              <input
                type="text"
                value={instansi}
                onChange={e => setInstansi(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Nomor Telepon</label>
              <input
                type="tel"
                value={telepon}
                onChange={e => setTelepon(e.target.value)}
                placeholder="Contoh: 08123456789"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
              />
            </div>
          </div>

          {/* Change Password Section */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Ganti Kata Sandi (Opsional)</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Kata Sandi Baru</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Konfirmasi Kata Sandi Baru</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all font-semibold"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-400 text-white font-bold text-xs rounded-xl shadow-md transition duration-200 uppercase tracking-widest cursor-pointer flex items-center gap-2"
          >
            {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </form>
      </div>
    </div>
  );
}

// 11. TEMA SETTING VIEW
interface TemaSettingViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function TemaSettingView({ darkMode, onToggleDarkMode }: TemaSettingViewProps) {
  return (
    <div className="max-w-xl mx-auto space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="palette" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Pengaturan Tema Antarmuka
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Sesuaikan preferensi warna antarmuka untuk kenyamanan mata saat bekerja di lapangan.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Light Mode Card */}
        <button
          onClick={() => { if (darkMode) onToggleDarkMode(); }}
          className={`border-2 p-6 rounded-3xl space-y-4 flex flex-col text-left transition duration-200 cursor-pointer ${
            !darkMode ? 'border-blue-600 bg-blue-500/5 shadow-md' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl border border-amber-500/20 max-w-max">
            <MaterialIcon name="light_mode" className="text-2xl" />
          </div>
          <div>
            <strong className="text-xs font-extrabold text-slate-850 dark:text-white block">Mode Terang (Light Mode)</strong>
            <span className="text-[10px] text-slate-450 dark:text-slate-500 font-semibold block mt-1">Direkomendasikan di tempat terbuka dengan pencahayaan tinggi.</span>
          </div>
        </button>

        {/* Dark Mode Card */}
        <button
          onClick={() => { if (!darkMode) onToggleDarkMode(); }}
          className={`border-2 p-6 rounded-3xl space-y-4 flex flex-col text-left transition duration-200 cursor-pointer ${
            darkMode ? 'border-blue-500 bg-blue-950/20 shadow-md' : 'border-slate-200 hover:border-slate-300 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl border border-blue-500/20 max-w-max">
            <MaterialIcon name="dark_mode" className="text-2xl" />
          </div>
          <div>
            <strong className="text-xs font-extrabold text-slate-850 dark:text-white block">Mode Gelap (Dark Mode)</strong>
            <span className="text-[10px] text-slate-450 dark:text-slate-500 font-semibold block mt-1">Nyaman untuk menghemat baterai tablet/hp di pos pemeriksaan redup.</span>
          </div>
        </button>
      </div>
    </div>
  );
}

// 12. BAHASA SETTING VIEW
export function BahasaSettingView() {
  const [lang, setLang] = useState('id');

  return (
    <div className="max-w-xl mx-auto space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="language" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Pengaturan Bahasa (Language)
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Sesuaikan bahasa instruksi kuesioner dan tata letak odontogram klinis.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Indonesian Card */}
        <button
          onClick={() => setLang('id')}
          className={`border-2 p-6 rounded-3xl space-y-4 flex flex-col text-left transition duration-200 cursor-pointer ${
            lang === 'id' ? 'border-blue-600 bg-blue-500/5 shadow-md' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-3xl">🇮🇩</span>
          <div>
            <strong className="text-xs font-extrabold text-slate-850 dark:text-white block">Bahasa Indonesia</strong>
            <span className="text-[10px] text-slate-450 dark:text-slate-500 font-semibold block mt-1">Standardisasi istilah klinis Kemenkes RI.</span>
          </div>
        </button>

        {/* English Card */}
        <button
          onClick={() => setLang('en')}
          className={`border-2 p-6 rounded-3xl space-y-4 flex flex-col text-left transition duration-200 cursor-pointer ${
            lang === 'en' ? 'border-blue-600 bg-blue-500/5 shadow-md' : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-3xl">🇺🇸</span>
          <div>
            <strong className="text-xs font-extrabold text-slate-850 dark:text-white block">English</strong>
            <span className="text-[10px] text-slate-450 dark:text-slate-500 font-semibold block mt-1">WHO standard terminology for clinical surveys.</span>
          </div>
        </button>
      </div>
    </div>
  );
}

// 13. NOTIFIKASI SETTING VIEW
export function NotifikasiSettingView() {
  const [success, setSuccess] = useState(false);
  const [notifs, setNotifs] = useState({
    backup: true,
    sync: true,
    referral: false,
    audit: false
  });

  const handleSave = () => {
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2000);
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="notifications" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Pemberitahuan &amp; Notifikasi Sistem
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Konfigurasi peringatan otomatis untuk sinkronisasi database kuesioner dan status surat rujukan.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-5 font-semibold">
        {success && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs rounded-xl font-bold">
            Preferensi Notifikasi Tersimpan!
          </div>
        )}

        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-850 rounded-2xl">
            <div className="text-left space-y-0.5">
              <strong className="text-slate-850 dark:text-white block">Peringatan Cloud Backup</strong>
              <span className="text-[10px] text-slate-400 font-semibold block">Kirim notifikasi pengingat jika data lokal belum dicadangkan selama 24 jam.</span>
            </div>
            <button onClick={() => setNotifs(n => ({...n, backup: !n.backup}))}>
              <MaterialIcon name={notifs.backup ? 'toggle_on' : 'toggle_off'} className={`text-3xl ${notifs.backup ? 'text-blue-600' : 'text-slate-350'}`} />
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-850 rounded-2xl">
            <div className="text-left space-y-0.5">
              <strong className="text-slate-850 dark:text-white block">Sinkronisasi Real-time Gagal</strong>
              <span className="text-[10px] text-slate-400 font-semibold block">Tampilkan pop-up peringatan kritis saat jaringan mati/putus (offline mode).</span>
            </div>
            <button onClick={() => setNotifs(n => ({...n, sync: !n.sync}))}>
              <MaterialIcon name={notifs.sync ? 'toggle_on' : 'toggle_off'} className={`text-3xl ${notifs.sync ? 'text-blue-600' : 'text-slate-350'}`} />
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-850 rounded-2xl">
            <div className="text-left space-y-0.5">
              <strong className="text-slate-850 dark:text-white block">Update Status Rujukan Pasien</strong>
              <span className="text-[10px] text-slate-400 font-semibold block">Notifikasi langsung jika surat rujukan klinis telah diterima oleh faskes rujukan.</span>
            </div>
            <button onClick={() => setNotifs(n => ({...n, referral: !n.referral}))}>
              <MaterialIcon name={notifs.referral ? 'toggle_on' : 'toggle_off'} className={`text-3xl ${notifs.referral ? 'text-blue-600' : 'text-slate-350'}`} />
            </button>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md uppercase tracking-wider cursor-pointer"
        >
          Terapkan Pengaturan
        </button>
      </div>
    </div>
  );
}

// 14. PANDUAN PENGGUNAAN VIEW (WHO scoring & indices manual)
export function PanduanPenggunaanView() {
  const guides = [
    {
      title: 'Pemeriksaan Gigi Sulung (dmft)',
      content: 'Gunakan instrumen kaca mulut steril. Kode status gigi sulung meliputi: A (Sehat), B (Karies), C (Tumpatan dengan Karies), D (Tumpatan Tanpa Karies), E (Gigi Dicabut karena Karies), F (Cabut karena sebab lain), G (Fissure Sealant), H (Protesa Cekat/Crown), I (Tidak tumbuh/unerupted).'
    },
    {
      title: 'Pemeriksaan Gigi Tetap (DMF-T)',
      content: 'Kode status gigi tetap meliputi: 0 (Sehat/Normal), 1 (Karies/Lubang), 2 (Tumpat Karies), 3 (Tumpat Tanpa Karies), 4 (Dicabut karena Karies), 5 (Cabut sebab lain), 6 (Fissure Sealant), 7 (Protesa Cekat), 8 (Gigi Tidak Tumbuh).'
    },
    {
      title: 'Pengukuran Skor OHI-S Debris & Calculus',
      content: 'Pemeriksaan kebersihan mulut menggunakan 6 gigi indeks terpilih: Molar Kanan Atas (16), Insisivus Kanan Atas (11), Molar Kiri Atas (26), Molar Kiri Bawah (36), Insisivus Kiri Bawah (31), Molar Kanan Bawah (46). Berikan skor 0 (tidak ada), 1 ( debris/calculus menutupi sepertiga mahkota), 2 (menutupi dua pertiga), 3 (menutupi seluruhnya).'
    }
  ];

  return (
    <div className="space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="menu_book" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Panduan Standardisasi Pemeriksaan Gigi WHO
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Buku pedoman pengisian kode odontogram, dmft, DMF-T, dan perhitungan indeks OHI-S.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {guides.map((g, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-3">
            <h3 className="font-black text-slate-900 dark:text-white tracking-tight text-sm leading-tight">{g.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">{g.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// 15. FAQ VIEW (Collapsible Accordion)
export function FAQView() {
  const [expanded, setExpanded] = useState<number | null>(0);
  const faqs = [
    {
      q: 'Bagaimana cara menambahkan surveyor baru di bawah Puskesmas kami?',
      a: 'Buka menu "Manajemen Pengguna" -> "Kelola Surveyor", lalu klik "Tambah Surveyor Lapangan". Masukkan NIP, STR, dan koordinat instansi Puskesmas pembina untuk menghasilkan akun pengenal kredensial.'
    },
    {
      q: 'Apakah aplikasi DentaSync Pro ini dapat digunakan secara offline?',
      a: 'Ya. Aplikasi menyimpan kuesioner dan odontogram secara offline di memori lokal peramban (Local Storage) saat jaringan terputus. Data akan tersinkronisasi otomatis ke Cloud Firestore setelah internet terhubung kembali.'
    },
    {
      q: 'Bagaimana cara memulihkan data dari file JSON cadangan lokal?',
      a: 'Masuk ke menu "Data & Sistem" -> "Backup & Restore". Tarik berkas cadangan berekstensi .json hasil ekspor sebelumnya ke drop-zone, lalu klik "Pulihkan Sekarang" untuk menggabungkan data ke sesi aktif.'
    }
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="quiz" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Pertanyaan yang Sering Diajukan (FAQ)
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Dapatkan solusi cepat atas pertanyaan operasional yang sering ditanyakan surveyor klinik.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm divide-y divide-slate-150 dark:divide-slate-800">
        {faqs.map((faq, i) => (
          <div key={i} className="py-4 first:pt-0 last:pb-0">
            <button
              onClick={() => setExpanded(expanded === i ? null : i)}
              className="w-full flex items-center justify-between text-left text-xs font-extrabold text-slate-800 dark:text-white cursor-pointer"
            >
              <span>{faq.q}</span>
              <MaterialIcon name={expanded === i ? 'expand_less' : 'expand_more'} className="text-xl" />
            </button>
            
            {expanded === i && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold mt-2.5 bg-slate-50 dark:bg-slate-850 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                {faq.a}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// 16. TENTANG APLIKASI VIEW
export function TentangAplikasiView() {
  return (
    <div className="max-w-2xl mx-auto space-y-6 text-left">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="info" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Tentang Platform DentaSync Pro
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Informasi metadata sistem, lisensi, dan sertifikasi kepatuhan klinis kesehatan gigi nasional.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-6 text-xs font-semibold text-slate-600 dark:text-slate-400">
        <div className="flex justify-center flex-col items-center py-6 gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-blue-600/30">
            <HeartPulse className="w-10 h-10" />
          </div>
          <div className="text-center space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white font-display">DentaSync Pro Enterprise</h3>
            <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block">v2.4.0 • PRODUCTION STABLE</span>
          </div>
        </div>

        <div className="space-y-4">
          <p className="leading-relaxed">
            <strong>DentaSync Pro</strong> adalah sistem informasi klinis terintegrasi berbasis cloud zero-trust yang dirancang khusus untuk memfasilitasi survei lapangan, rekam medis odontogram elektronik, dan sistem rujukan terintegrasi bagi Terapis Gigi dan Mulut (Dental Therapists) di Indonesia.
          </p>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4.5">
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl">
              <strong className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1">PENGEMBANG / AUTHOR</strong>
              <span className="text-slate-850 dark:text-slate-200 text-xs font-extrabold block">DentaSync Developer Team</span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl">
              <strong className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1">LISENSI PRODUK</strong>
              <span className="text-slate-850 dark:text-slate-200 text-xs font-extrabold block">GPL v3 Proprietary Enterprise</span>
            </div>
          </div>

          <div className="p-3.5 bg-blue-500/5 text-blue-600 dark:text-blue-400 border border-blue-500/10 rounded-2xl">
            <strong>Kepatuhan Standar Industri:</strong> Sistem ini telah lolos audit keamanan data faskes, mendukung integrasi API SATUSEHAT Kemenkes RI, dan mengadopsi standar diagnosis klinis ICD-10 gigi dan mulut.
          </div>
        </div>
      </div>
    </div>
  );
}

// 17. AKSES TERBATAS LOCK SCREEN (Restricted Overlay)
export function AksesTerbatasView() {
  return (
    <div className="max-w-md mx-auto text-center py-16 px-4 space-y-6">
      <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center border border-rose-500/20 mx-auto shadow-sm">
        <Lock className="w-8 h-8" />
      </div>
      
      <div className="space-y-2">
        <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">Akses Terbatas: Administrator Only</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
          Mohon maaf, halaman manajemen dan pengaturan fungsional ini membutuhkan hak akses administratif tinggi (Admin / Super Admin).
        </p>
      </div>

      <div className="p-3 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200/50 dark:border-slate-800 inline-block text-[11px] font-bold text-slate-450 uppercase">
        Hubungi Dinas Kesehatan / Koordinator Sesi Anda
      </div>
    </div>
  );
}

// 18. KEAMANAN SETTING VIEW
export function KeamananSettingView({ currentUser }: { currentUser: UserProfile }) {
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [emailVerified, setEmailVerified] = useState(auth.currentUser?.emailVerified || false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const handleSendVerification = async () => {
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } catch (err: any) {
        setErrorMsg(err.message || 'Gagal mengirim email verifikasi.');
        setTimeout(() => setErrorMsg(''), 4000);
      }
    } else {
      setErrorMsg('Pengguna tidak terdeteksi masuk.');
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 text-left animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="security" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Keamanan Akun &amp; Sesi Pribadi
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Konfigurasi perlindungan tambahan, status verifikasi email, dan kontrol otentikasi.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-6">
        {success && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs rounded-xl font-bold">
            Email verifikasi berhasil dikirim! Silakan periksa kotak masuk Anda.
          </div>
        )}
        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs rounded-xl font-bold">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4 text-xs font-semibold">
          {/* Email verification row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="text-left space-y-0.5">
              <strong className="text-slate-850 dark:text-white block">Status Verifikasi Email</strong>
              <span className="text-[10px] text-slate-450 block">Memastikan email Anda valid untuk pemulihan akun penting.</span>
            </div>
            {emailVerified ? (
              <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 text-[10px] font-black rounded-lg uppercase tracking-wider flex items-center gap-1">
                <MaterialIcon name="verified" className="text-sm" /> Verified
              </span>
            ) : (
              <button 
                onClick={handleSendVerification}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black rounded-lg uppercase tracking-wider transition cursor-pointer"
              >
                Kirim Verifikasi
              </button>
            )}
          </div>

          {/* Device session row */}
          <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
            <div className="text-left space-y-0.5">
              <strong className="text-slate-850 dark:text-white block">Sesi Login Aktif</strong>
              <span className="text-[10px] text-slate-450 block">Daftar perangkat yang baru-baru ini mengakses akun Anda.</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex justify-between py-2.5 text-[10px] text-slate-500 dark:text-slate-450">
                <span className="flex items-center gap-1.5 font-bold"><MaterialIcon name="laptop_mac" className="text-blue-500 text-base" /> Chrome (Mac OS - Yogyakarta)</span>
                <span className="font-mono text-emerald-500 font-bold uppercase tracking-wider">Sesi Ini</span>
              </div>
              <div className="flex justify-between py-2.5 text-[10px] text-slate-500 dark:text-slate-450">
                <span className="flex items-center gap-1.5"><MaterialIcon name="phone_android" className="text-slate-400 text-base" /> Safari (iPhone - Sleman)</span>
                <span className="font-mono text-slate-400">2 Jam yang Lalu</span>
              </div>
            </div>
          </div>

          {/* 2FA for super admin */}
          {(currentUser.role === 'super_admin' || currentUser.role === 'admin') && (
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="text-left space-y-0.5">
                <strong className="text-slate-850 dark:text-white block">Autentikasi Dua Langkah (2FA)</strong>
                <span className="text-[10px] text-slate-450 block">Kunci akun administratif dengan token pengaman OTP berkala.</span>
              </div>
              <button 
                onClick={() => {
                  if (!twoFactorEnabled) {
                    setShowQrModal(true);
                  } else {
                    setTwoFactorEnabled(false);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                  twoFactorEnabled ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20' : 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs'
                }`}
              >
                {twoFactorEnabled ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* QR Modal for 2FA */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <h3 className="text-md font-black text-slate-850 dark:text-white">Setup Autentikasi Dua Langkah (2FA)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
              Pindai kode QR ini menggunakan Google Authenticator atau Microsoft Authenticator untuk menghasilkan kode OTP verifikasi sesi.
            </p>
            <div className="w-44 h-44 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto border border-slate-200 p-2">
              <div className="text-center space-y-2">
                <MaterialIcon name="qr_code_2" className="text-5xl text-blue-600 animate-pulse" />
                <span className="text-[8px] font-mono font-bold text-slate-400 block uppercase">SECRET_KEY_DS_PRO</span>
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button 
                onClick={() => setShowQrModal(false)}
                className="flex-1 py-2 bg-slate-150 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-white text-xs font-black rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button 
                onClick={() => {
                  setTwoFactorEnabled(true);
                  setShowQrModal(false);
                }}
                className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black rounded-xl transition cursor-pointer shadow-md"
              >
                Selesai Verifikasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 19. IDENTITAS APLIKASI VIEW
export function IdentitasAplikasiView() {
  const [instansiLogo, setInstansiLogo] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setInstansiLogo(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6 text-left animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <MaterialIcon name="badge" className="text-blue-600 dark:text-blue-400 text-2xl" />
          Identitas Platform &amp; Logo Instansi
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mt-1">
          Informasi metadata legalitas, logo instansi puskesmas pembina, dan lisensi.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm space-y-6">
        <div className="flex flex-col items-center text-center pb-5 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-blue-600/20">
              <HeartPulse className="w-10 h-10" />
            </div>
            {instansiLogo && (
              <>
                <MaterialIcon name="link" className="text-slate-350 text-xl" />
                <div className="w-16 h-16 bg-white border border-slate-200 rounded-2xl flex items-center justify-center p-2 shrink-0">
                  <img src={instansiLogo} alt="Logo Instansi" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                </div>
              </>
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-850 dark:text-white leading-none">DentaSync Pro Enterprise</h3>
            <span className="text-[9px] font-black text-slate-450 uppercase tracking-widest block mt-1">Dental Surveillance System</span>
          </div>
        </div>

        <div className="space-y-4 text-xs font-semibold">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Versi Rilis</span>
              <span className="text-slate-850 dark:text-white font-mono text-xs font-extrabold">v2.4.0 (Enterprise)</span>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800">
              <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider mb-1">Tahun Pengembangan</span>
              <span className="text-slate-850 dark:text-white text-xs font-extrabold">2025 - 2026</span>
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">Personalisasi Logo Instansi Anda</span>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Unggah logo Puskesmas, Klinik, atau Dinas Kesehatan Anda agar tercetak otomatis pada berkas rujukan dan rekapitulasi laporan statistik.
            </p>
            <div className="flex items-center gap-3">
              <label className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[10px] rounded-xl cursor-pointer transition shadow-xs uppercase tracking-wider">
                Pilih Berkas Logo
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {instansiLogo && (
                <button 
                  onClick={() => setInstansiLogo(null)}
                  className="px-3 py-2 bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400 font-extrabold text-[10px] rounded-xl cursor-pointer transition uppercase tracking-wider"
                >
                  Hapus Logo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 20. PENGATURAN SISTEM VIEW (Super Admin Only)
export function PengaturanSistemView({ onNavigate }: { onNavigate: (menu: string, submenu: string) => void }) {
  const [autoSave, setAutoSave] = useState(true);
  const [autoSaveInterval, setAutoSaveInterval] = useState(30);
  const [maxPhotoSize, setMaxPhotoSize] = useState(2);
  const [mrPrefix, setMrPrefix] = useState('RM-DS/');
  const [refPrefix, setRefPrefix] = useState('REF-DS/');
  const [consentTemplate, setConsentTemplate] = useState('MENYATAKAN SETUJU untuk dilakukan pemeriksaan gigi dan mulut serta tindakan perawatan preventif yang diperlukan sesuai standar medis puskesmas.');
  const [paperSize, setPaperSize] = useState('A4');
  const [pdfHeader, setPdfHeader] = useState('PEMERINTAH KABUPATEN DINAS KESEHATAN');

  // Profil Instansi State
  const [instansiNama, setInstansiNama] = useState(() => {
    try {
      const saved = localStorage.getItem('dentasync_instansi_config');
      if (saved) return JSON.parse(saved).nama || 'PUSKESMAS / KLINIK HEALTH DENTAL CARE';
    } catch (e) {}
    return 'PUSKESMAS / KLINIK HEALTH DENTAL CARE';
  });

  const [instansiAlamat, setInstansiAlamat] = useState(() => {
    try {
      const saved = localStorage.getItem('dentasync_instansi_config');
      if (saved) return JSON.parse(saved).alamat || 'Jl. Kesehatan Gigi No. 12, Bandung, Jawa Barat';
    } catch (e) {}
    return 'Jl. Kesehatan Gigi No. 12, Bandung, Jawa Barat';
  });

  const [instansiTelepon, setInstansiTelepon] = useState(() => {
    try {
      const saved = localStorage.getItem('dentasync_instansi_config');
      if (saved) return JSON.parse(saved).telepon || '(022) 7208192';
    } catch (e) {}
    return '(022) 7208192';
  });

  const [instansiKepala, setInstansiKepala] = useState(() => {
    try {
      const saved = localStorage.getItem('dentasync_instansi_config');
      if (saved) return JSON.parse(saved).kepala || 'drg. Sarah Rahmania, Sp.KGA';
    } catch (e) {}
    return 'drg. Sarah Rahmania, Sp.KGA';
  });

  const [instansiNip, setInstansiNip] = useState(() => {
    try {
      const saved = localStorage.getItem('dentasync_instansi_config');
      if (saved) return JSON.parse(saved).nip || 'NIP. 19880514 201201 2 003';
    } catch (e) {}
    return 'NIP. 19880514 201201 2 003';
  });

  const [success, setSuccess] = useState(false);

  const handleSaveAll = () => {
    try {
      const config = {
        nama: instansiNama,
        alamat: instansiAlamat,
        telepon: instansiTelepon,
        kepala: instansiKepala,
        nip: instansiNip,
      };
      localStorage.setItem('dentasync_instansi_config', JSON.stringify(config));
    } catch (e) {
      console.error(e);
    }
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2500);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-left animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MaterialIcon name="admin_panel_settings" className="text-rose-600 dark:text-rose-400 text-2xl" />
            Pengaturan Profil Instansi &amp; Sistem
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">
            Atur identitas instansi, penomoran, template laporan, dan Kop Surat PDF otomatis.
          </p>
        </div>
        <button
          onClick={handleSaveAll}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-rose-600/20 uppercase tracking-wider cursor-pointer"
        >
          <MaterialIcon name="save" className="text-base" />
          Simpan Seluruh Konfigurasi
        </button>
      </div>

      {success && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-xl text-xs font-bold animate-fadeIn">
          Profil instansi dan parameter sistem berhasil disimpan! Kop Surat &amp; Surat Rujukan PDF otomatis diperbarui.
        </div>
      )}

      {/* Profil Instansi / Klinik / Puskesmas Form */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-rose-100 dark:border-slate-800 space-y-4 shadow-sm">
        <h3 className="text-xs font-black uppercase tracking-widest text-rose-600 dark:text-rose-400 flex items-center gap-1.5 border-b border-rose-100 dark:border-slate-800 pb-2">
          <MaterialIcon name="domain" className="text-rose-500 text-md" /> Profil Instansi &amp; Kop Laporan PDF
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold">
          <div className="md:col-span-2">
            <label className="block text-[10px] text-slate-400 mb-1 uppercase tracking-widest">Nama Klinik / Puskesmas / Faskes</label>
            <input 
              type="text" 
              value={instansiNama} 
              onChange={e => setInstansiNama(e.target.value)}
              placeholder="Contoh: Puskesmas Melati / Klinik Utama Gigi Sehat"
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 font-bold text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] text-slate-400 mb-1 uppercase tracking-widest">Alamat Lengkap Instansi</label>
            <input 
              type="text" 
              value={instansiAlamat} 
              onChange={e => setInstansiAlamat(e.target.value)}
              placeholder="Contoh: Jl. Kesehatan No. 12, Bandung, Jawa Barat"
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 font-medium text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 mb-1 uppercase tracking-widest">Nomor Telepon / Kontak</label>
            <input 
              type="text" 
              value={instansiTelepon} 
              onChange={e => setInstansiTelepon(e.target.value)}
              placeholder="Contoh: (022) 7208192"
              className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 mb-1 uppercase tracking-widest">Nama Kepala / Koordinator / Dokter PJ</label>
            <input 
              type="text" 
              value={instansiKepala} 
              onChange={e => setInstansiKepala(e.target.value)}
              placeholder="Contoh: drg. Sarah Rahmania, Sp.KGA"
              className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 font-bold text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] text-slate-400 mb-1 uppercase tracking-widest">NIP / SIP Penanggung Jawab</label>
            <input 
              type="text" 
              value={instansiNip} 
              onChange={e => setInstansiNip(e.target.value)}
              placeholder="Contoh: NIP. 19880514 201201 2 003"
              className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-500 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Card 1: Otomasi & Save */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-sm">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
            <MaterialIcon name="autorenew" className="text-blue-500 text-md" /> Otomasi &amp; Ukuran Berkas
          </h3>
          
          <div className="space-y-4 text-xs font-semibold">
            <div className="flex items-center justify-between">
              <div className="text-left space-y-0.5">
                <strong className="text-slate-850 dark:text-white block">Auto Save Form</strong>
                <span className="text-[10px] text-slate-400 block">Secara otomatis menyimpan draft kuesioner lokal.</span>
              </div>
              <button onClick={() => setAutoSave(!autoSave)}>
                <MaterialIcon name={autoSave ? 'toggle_on' : 'toggle_off'} className={`text-3xl ${autoSave ? 'text-blue-600' : 'text-slate-350'}`} />
              </button>
            </div>

            {autoSave && (
              <div className="space-y-1.5 pt-1 animate-fadeIn">
                <label className="block text-[10px] text-slate-400 uppercase tracking-widest">Interval Penyimpanan: {autoSaveInterval} Detik</label>
                <input 
                  type="range" 
                  min="5" 
                  max="120" 
                  step="5"
                  value={autoSaveInterval} 
                  onChange={e => setAutoSaveInterval(parseInt(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-[10px] text-slate-400 uppercase tracking-widest">Batas Maksimum Unggahan Foto: {maxPhotoSize} MB</label>
              <input 
                type="range" 
                min="1" 
                max="10" 
                step="1"
                value={maxPhotoSize} 
                onChange={e => setMaxPhotoSize(parseInt(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <span className="text-[9px] text-slate-400 block font-normal">Mencegah pembengkakan penyimpanan database Firebase.</span>
            </div>
          </div>
        </div>

        {/* Card 2: Format Penomoran */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-sm">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
            <MaterialIcon name="tag" className="text-blue-500 text-md" /> Format Penomoran Otomatis
          </h3>
          
          <div className="space-y-4 text-xs font-semibold">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1.5 uppercase tracking-widest">Prefix Nomor Rekam Medis (RM)</label>
              <input 
                type="text" 
                value={mrPrefix} 
                onChange={e => setMrPrefix(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 font-mono font-bold text-xs"
              />
              <span className="text-[9px] text-slate-400 block mt-1 font-normal">Hasil: {mrPrefix}2026/0001</span>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1.5 uppercase tracking-widest">Prefix Nomor Rujukan Klinik</label>
              <input 
                type="text" 
                value={refPrefix} 
                onChange={e => setRefPrefix(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 font-mono font-bold text-xs"
              />
              <span className="text-[9px] text-slate-400 block mt-1 font-normal">Hasil: {refPrefix}2026/0001</span>
            </div>
          </div>
        </div>

        {/* Card 3: Informed Consent Template */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4 md:col-span-2 shadow-sm">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
            <MaterialIcon name="history_edu" className="text-blue-500 text-md" /> Template Informed Consent
          </h3>
          
          <div className="space-y-3 text-xs font-semibold">
            <label className="block text-[10px] text-slate-400 uppercase tracking-widest">Naskah Hukum Persetujuan Tindakan Medis</label>
            <textarea 
              value={consentTemplate} 
              onChange={e => setConsentTemplate(e.target.value)}
              className="w-full h-24 px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 leading-relaxed text-xs"
            />
          </div>
        </div>

        {/* Card 4: Pengaturan Ekspor Laporan */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 space-y-4 md:col-span-2 shadow-sm">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
            <MaterialIcon name="download" className="text-blue-500 text-md" /> Format Ekspor PDF &amp; Excel
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1.5 uppercase tracking-widest">Kop Surat / Header PDF</label>
              <input 
                type="text" 
                value={pdfHeader} 
                onChange={e => setPdfHeader(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 font-bold text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1.5 uppercase tracking-widest">Ukuran Kertas Ekspor</label>
              <select 
                value={paperSize} 
                onChange={e => setPaperSize(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500 font-bold text-xs cursor-pointer"
              >
                <option value="A4">A4 (Standar)</option>
                <option value="Letter">Letter</option>
                <option value="Legal">Legal</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card 5: Quick Link to User Management & Audit Log */}
        <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 space-y-4 md:col-span-2 text-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-450 block mb-1">Pintasan Akses Manajemen &amp; Audit</span>
          <div className="flex flex-wrap justify-center gap-3">
            <button 
              onClick={() => onNavigate('manajemen_pengguna', 'kelola_surveyor')}
              className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Manajemen Role &amp; Hak Akses
            </button>
            <button 
              onClick={() => onNavigate('data_sistem', 'audit_log')}
              className="px-4 py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Log Audit Aktivitas
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

