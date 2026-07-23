import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, addDoc, updateDoc, doc, deleteDoc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PatientReferral, UserProfile } from '../types';
import { logActivity } from '../lib/auditService';
import { 
  FileCheck, 
  Plus, 
  Search, 
  Filter, 
  FileText, 
  Printer, 
  Trash2, 
  Edit3, 
  FilePlus, 
  Activity, 
  User, 
  MapPin, 
  Building, 
  AlertTriangle,
  Loader2,
  CheckCircle,
  Clock,
  Ban,
  CalendarDays,
  FileSignature
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { motion, AnimatePresence } from 'motion/react';

interface ReferralSystemProps {
  currentUser: UserProfile;
  initialShowForm?: boolean;
}

export default function ReferralSystem({ currentUser, initialShowForm = false }: ReferralSystemProps) {
  const [referrals, setReferrals] = useState<PatientReferral[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modal State
  const [showFormModal, setShowFormModal] = useState(initialShowForm);
  const [editTarget, setEditTarget] = useState<PatientReferral | null>(null);

  useEffect(() => {
    setShowFormModal(initialShowForm);
  }, [initialShowForm]);

  // Form Fields
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [umur, setUmur] = useState<number>(0);
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [alamat, setAlamat] = useState('');
  const [hasilPemeriksaan, setHasilPemeriksaan] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [alasanRujukan, setAlasanRujukan] = useState('');
  const [tujuanRujukan, setTujuanRujukan] = useState('');
  const [prioritas, setPrioritas] = useState<'Normal' | 'Mendesak'>('Normal');
  const [catatan, setCatatan] = useState('');
  const [status, setStatus] = useState<'Draft' | 'Terkirim' | 'Diterima' | 'Selesai'>('Draft');

  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Fetch real-time referrals
  useEffect(() => {
    const q = query(collection(db, 'referrals'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const referralsData: PatientReferral[] = [];
      snapshot.forEach((doc) => {
        referralsData.push({ id: doc.id, ...doc.data() } as PatientReferral);
      });
      setReferrals(referralsData);
      setLoading(false);
    }, (error) => {
      console.error("Gagal memuat surat rujukan:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setNamaPasien('');
    setNik('');
    setUmur(0);
    setJenisKelamin('Laki-laki');
    setAlamat('');
    setHasilPemeriksaan('');
    setDiagnosis('');
    setAlasanRujukan('');
    setTujuanRujukan('');
    setPrioritas('Normal');
    setCatatan('');
    setStatus('Draft');
    setFormError('');
    setEditTarget(null);
  };

  const generateReferralId = (): string => {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `RUJ-${dateStr}-${rand}`;
  };

  const handleOpenAdd = () => {
    resetForm();
    setShowFormModal(true);
  };

  const handleOpenEdit = (ref: PatientReferral) => {
    resetForm();
    setEditTarget(ref);
    setNamaPasien(ref.namaPasien);
    setNik(ref.nik || '');
    setUmur(ref.umur);
    setJenisKelamin(ref.jenisKelamin);
    setAlamat(ref.alamat);
    setHasilPemeriksaan(ref.hasilPemeriksaan);
    setDiagnosis(ref.diagnosis);
    setAlasanRujukan(ref.alasanRujukan);
    setTujuanRujukan(ref.tujuanRujukan);
    setPrioritas(ref.prioritas);
    setCatatan(ref.catatan || '');
    setStatus(ref.status);
    setShowFormModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!namaPasien.trim() || !alamat.trim() || !hasilPemeriksaan.trim() || !diagnosis.trim() || !tujuanRujukan.trim()) {
      setFormError('Harap lengkapi semua kolom wajib.');
      return;
    }

    setFormLoading(true);

    try {
      if (editTarget) {
        // Update Referral
        const docRef = doc(db, 'referrals', editTarget.id!);
        const updatedPayload: Partial<PatientReferral> = {
          namaPasien: namaPasien.trim(),
          nik: nik.trim(),
          umur,
          jenisKelamin,
          alamat: alamat.trim(),
          hasilPemeriksaan: hasilPemeriksaan.trim(),
          diagnosis: diagnosis.trim(),
          alasanRujukan: alasanRujukan.trim(),
          tujuanRujukan: tujuanRujukan.trim(),
          prioritas,
          catatan: catatan.trim(),
          status
        };

        await updateDoc(docRef, updatedPayload);
        await logActivity(currentUser, 'edit_data', `Memperbarui Surat Rujukan ${editTarget.noRujukan} untuk pasien ${namaPasien}`, 'berhasil');
      } else {
        // Create Referral
        const newNo = generateReferralId();
        const newPayload: PatientReferral = {
          noRujukan: newNo,
          tanggal: new Date().toISOString().slice(0, 10),
          namaPasien: namaPasien.trim(),
          nik: nik.trim(),
          umur,
          jenisKelamin,
          alamat: alamat.trim(),
          hasilPemeriksaan: hasilPemeriksaan.trim(),
          diagnosis: diagnosis.trim(),
          alasanRujukan: alasanRujukan.trim(),
          tujuanRujukan: tujuanRujukan.trim(),
          prioritas,
          namaPemeriksa: currentUser.nama,
          pemeriksaEmail: currentUser.email,
          catatan: catatan.trim(),
          status,
          createdAt: new Date().toISOString()
        };

        await addDoc(collection(db, 'referrals'), newPayload);
        await logActivity(currentUser, 'tambah_data', `Membuat Surat Rujukan Baru ${newNo} untuk pasien ${namaPasien}`, 'berhasil');
      }

      setShowFormModal(false);
      resetForm();
    } catch (err: any) {
      setFormError('Gagal memproses rujukan: ' + err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteReferral = async (id: string, no: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus surat rujukan ${no}?`)) return;
    try {
      await deleteDoc(doc(db, 'referrals', id));
      await logActivity(currentUser, 'hapus_data', `Menghapus Surat Rujukan ${no} secara permanen`, 'berhasil');
    } catch (err: any) {
      alert('Gagal menghapus rujukan: ' + err.message);
    }
  };

  const handleUpdateStatus = async (ref: PatientReferral, newStatus: PatientReferral['status']) => {
    try {
      const docRef = doc(db, 'referrals', ref.id!);
      await updateDoc(docRef, { status: newStatus });
      await logActivity(currentUser, 'edit_data', `Mengubah status rujukan ${ref.noRujukan} menjadi ${newStatus}`, 'berhasil');
    } catch (err: any) {
      alert('Gagal memperbarui status rujukan: ' + err.message);
    }
  };

  const printReferralPdf = async (ref: PatientReferral) => {
    try {
      const doc = new jsPDF();
      const dateFormatted = new Date(ref.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      
      // Professional Header Letterhead - Pink/Rose Accent Theme
      doc.setFillColor(225, 29, 72); // Rose 600 header banner
      doc.rect(0, 0, 210, 32, 'F');

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(255, 255, 255);
      doc.text('DENTASYNC HEALTH NETWORK', 14, 16);
      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.text('Sistem Rujukan Terintegrasi Pelayanan Kesehatan Gigi & Mulut', 14, 22);
      doc.text(`Dokumen Resmi Rujukan Pasien - No. Dokumen: ${ref.noRujukan}`, 14, 27);

      // Document Title
      doc.setTextColor(15, 23, 42); // slate-900
      doc.setFontSize(14);
      doc.setFont('Helvetica', 'bold');
      doc.text('SURAT RUJUKAN PASIEN KESEHATAN GIGI', 105, 45, { align: 'center' });

      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Nomor Rujukan: ${ref.noRujukan}  |  Tanggal: ${dateFormatted}  |  Prioritas: ${ref.prioritas.toUpperCase()}`, 105, 51, { align: 'center' });

      // Highlighted Box: Destination Faskes / Kemana
      doc.setFillColor(254, 242, 242); // Rose-50
      doc.rect(14, 57, 182, 16, 'F');
      doc.setDrawColor(252, 165, 165); // Rose-300
      doc.rect(14, 57, 182, 16, 'S');

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(159, 18, 57); // Rose-900
      doc.text('KEPADA YTH. FASKES / DOKTER TUJUAN RUJUKAN:', 18, 63);
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(ref.tujuanRujukan.toUpperCase(), 18, 69);

      let currentY = 82;

      // Section 1: Data Pasien
      doc.setFontSize(10);
      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text('I. IDENTITAS DEMOGRAFI PASIEN', 14, currentY);
      
      currentY += 6;
      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(`• Nama Lengkap   : ${ref.namaPasien}`, 18, currentY);
      doc.text(`• NIK Pasien      : ${ref.nik || '-'}`, 18, currentY + 5);
      doc.text(`• Umur / Gender  : ${ref.umur} Tahun  /  ${ref.jenisKelamin}`, 18, currentY + 10);
      
      const splitAlamat = doc.splitTextToSize(`• Alamat Lengkap : ${ref.alamat}`, 170);
      doc.text(splitAlamat, 18, currentY + 15);

      currentY += 15 + (splitAlamat.length * 5) + 6;

      // Section 2: Hasil Pemeriksaan & Diagnosis
      doc.setFontSize(10);
      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text('II. TEMUAN KLINIS & DIAGNOSIS', 14, currentY);
      
      currentY += 6;
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      const splitHasil = doc.splitTextToSize(`• Temuan Klinis  : ${ref.hasilPemeriksaan}`, 170);
      doc.text(splitHasil, 18, currentY);
      
      currentY += (splitHasil.length * 5) + 2;
      const splitDiag = doc.splitTextToSize(`• Diagnosis Utama: ${ref.diagnosis}`, 170);
      doc.setFont('Helvetica', 'bold');
      doc.text(splitDiag, 18, currentY);

      currentY += (splitDiag.length * 5) + 6;

      // Section 3: Rencana Tindak Lanjut Rujukan
      doc.setFontSize(10);
      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text('III. ALASAN RUJUKAN & CATATAN', 14, currentY);

      currentY += 6;
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      const splitAlasan = doc.splitTextToSize(`• Alasan Dirujuk : ${ref.alasanRujukan}`, 170);
      doc.text(splitAlasan, 18, currentY);
      
      currentY += (splitAlasan.length * 5) + 2;
      if (ref.catatan) {
        const splitCat = doc.splitTextToSize(`• Catatan Medis  : ${ref.catatan}`, 170);
        doc.text(splitCat, 18, currentY);
        currentY += (splitCat.length * 5) + 4;
      }

      doc.text('Mohon penanganan dan perawatan spesialis lebih lanjut. Atas kerja samanya kami ucapkan terima kasih.', 14, currentY + 4);

      // Section 4: Signature Area (TTD)
      let sigY = Math.max(currentY + 22, 215);
      if (sigY > 240) sigY = 220; // ensure fits nicely on 1 page

      doc.setDrawColor(226, 232, 240);
      doc.line(14, sigY - 6, 196, sigY - 6);

      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.setTextColor(71, 85, 105);

      // Left signature box: Penerima Rujukan
      doc.text('Penerima / Faskes Tujuan,', 20, sigY);
      doc.text('( .................................................. )', 20, sigY + 24);
      doc.text('Tanda Tangan & Stempel Faskes', 20, sigY + 29);

      // Right signature box: Pengirim / Dokter Pemeriksa
      doc.text(`Kota DentaSync, ${dateFormatted}`, 130, sigY);
      doc.text('Dokter / Petugas Pengirim Rujukan,', 130, sigY + 5);
      
      doc.setFont('Helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`( ${ref.namaPemeriksa} )`, 130, sigY + 24);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`SIP / Email: ${ref.pemeriksaEmail}`, 130, sigY + 29);

      // Bottom footer line
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Dokumen Resmi DentaSync Pro | Terverifikasi Digital | ID: ${ref.id || 'N/A'}`, 14, 285);

      doc.save(`Surat_Rujukan_DentaSync_${ref.noRujukan}.pdf`);
      await logActivity(currentUser, 'ekspor_laporan', `Mencetak PDF Surat Rujukan ${ref.noRujukan}`, 'berhasil');
    } catch (err: any) {
      alert('Gagal ekspor PDF: ' + err.message);
    }
  };

  // Filter Computation
  const filteredReferrals = referrals.filter((ref) => {
    const matchesSearch = 
      ref.namaPasien.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ref.noRujukan.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (ref.nik || '').includes(searchTerm) ||
      ref.tujuanRujukan.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesPriority = priorityFilter ? ref.prioritas === priorityFilter : true;
    const matchesStatus = statusFilter ? ref.status === statusFilter : true;

    return matchesSearch && matchesPriority && matchesStatus;
  });

  const getStatusIcon = (st: PatientReferral['status']) => {
    switch (st) {
      case 'Draft': return <Clock className="w-4 h-4 text-slate-500" />;
      case 'Terkirim': return <Activity className="w-4 h-4 text-blue-500" />;
      case 'Diterima': return <FileCheck className="w-4 h-4 text-emerald-500" />;
      case 'Selesai': return <CheckCircle className="w-4 h-4 text-emerald-600" />;
    }
  };

  const getStatusBadge = (st: PatientReferral['status']) => {
    switch (st) {
      case 'Draft': return <span className="px-2 py-0.5 text-[9px] font-black bg-slate-100 text-slate-700 border border-slate-200 rounded-md uppercase tracking-wider">Draft</span>;
      case 'Terkirim': return <span className="px-2 py-0.5 text-[9px] font-black bg-blue-50 text-blue-700 border border-blue-100/60 rounded-md uppercase tracking-wider">Terkirim</span>;
      case 'Diterima': return <span className="px-2 py-0.5 text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-md uppercase tracking-wider">Diterima</span>;
      case 'Selesai': return <span className="px-2 py-0.5 text-[9px] font-black bg-emerald-600 text-white border border-emerald-500 rounded-md uppercase tracking-wider">Selesai</span>;
    }
  };

  return (
    <div className="space-y-6" id="referral-system-panel">
      {/* Control Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/30 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
            <FileSignature className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-800 dark:text-white font-display">Sistem Rujukan Pasien</h3>
            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Buat surat rujukan instan dengan identifikasi nomor rujukan otomatis dan ekspor PDF</p>
          </div>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-md shadow-blue-600/20 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-blue-200" />
          <span>Buat Rujukan Baru</span>
        </button>
      </div>

      {/* Filter and Search controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-slate-400" />
            </span>
            <input
              type="text"
              placeholder="Cari nama pasien, No. Rujukan, NIK, tujuan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            />
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <AlertTriangle className="w-4 h-4 text-slate-400" />
            </span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="">Semua Tingkat Prioritas</option>
              <option value="Normal">Normal</option>
              <option value="Mendesak">Mendesak</option>
            </select>
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <FileCheck className="w-4 h-4 text-slate-400" />
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="">Semua Status Rujukan</option>
              <option value="Draft">Draft</option>
              <option value="Terkirim">Terkirim</option>
              <option value="Diterima">Diterima</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>

          <div className="text-right flex items-center justify-end text-[11px] font-bold text-slate-400">
            Ditemukan {filteredReferrals.length} rujukan pasien
          </div>
        </div>

        {/* Real-time referral Cards & list */}
        <div className="mt-6" id="referrals-table-wrapper">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              <p className="text-xs text-slate-400 font-bold mt-2">Sinkronisasi data rujukan dari Firestore...</p>
            </div>
          ) : filteredReferrals.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <FileCheck className="w-8 h-8 text-blue-300 mx-auto mb-2 animate-bounce" />
              <p className="text-xs font-bold">Belum ada surat rujukan pasien yang dibuat.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredReferrals.map((ref) => (
                <div 
                  key={ref.id} 
                  className={`border rounded-2xl p-5 bg-white dark:bg-slate-900 shadow-2xs relative overflow-hidden flex flex-col justify-between transition-all duration-200 ${ref.prioritas === 'Mendesak' ? 'border-rose-200/60 hover:border-rose-300 dark:border-rose-950 bg-rose-50/5' : 'border-slate-200/60 hover:border-blue-200 dark:border-slate-800'}`}
                >
                  {/* Priority Indicator Line */}
                  <div className={`absolute top-0 left-0 right-0 h-1.5 ${ref.prioritas === 'Mendesak' ? 'bg-rose-500' : 'bg-blue-500'}`} />

                  <div>
                    {/* ID and Action block */}
                    <div className="flex items-center justify-between mb-3.5">
                      <div className="flex flex-col">
                        <span className="font-mono text-[10px] text-slate-400 font-bold">{ref.noRujukan}</span>
                        <span className="text-[10px] text-slate-400 font-bold">{new Date(ref.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {getStatusBadge(ref.status)}
                        {ref.prioritas === 'Mendesak' && (
                          <span className="px-2 py-0.5 text-[9px] font-black bg-rose-500 text-white rounded-md uppercase tracking-wider">Mendesak</span>
                        )}
                      </div>
                    </div>

                    {/* Patient identity details */}
                    <div className="flex items-start gap-2.5 mb-4">
                      <div className="w-8 h-8 bg-slate-50 dark:bg-slate-800/80 rounded-lg flex items-center justify-center shrink-0 text-slate-500">
                        <User className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-slate-800 dark:text-white truncate">{ref.namaPasien}</h4>
                        <p className="text-[10px] text-slate-400 font-bold">NIK: {ref.nik || '-'} | {ref.umur} Tahun | {ref.jenisKelamin}</p>
                      </div>
                    </div>

                    {/* Destination and analysis detail */}
                    <div className="space-y-2 py-3 border-t border-b border-slate-100 dark:border-slate-800/60 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-white">
                        <Building className="w-4 h-4 text-slate-400" />
                        <span>Ke: {ref.tujuanRujukan}</span>
                      </div>

                      <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                        <strong className="text-slate-600 dark:text-slate-400 font-semibold">Diagnosis:</strong> {ref.diagnosis}
                      </p>

                      <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                        <strong className="text-slate-600 dark:text-slate-400 font-semibold">Alasan:</strong> {ref.alasanRujukan}
                      </p>
                    </div>
                  </div>

                  {/* Actions and Status updates */}
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-50 dark:border-slate-800/40">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-slate-400">Set Status:</span>
                      <select
                        value={ref.status}
                        onChange={(e) => handleUpdateStatus(ref, e.target.value as any)}
                        className="bg-slate-50 dark:bg-slate-800 border-none text-[10px] font-extrabold text-blue-600 dark:text-blue-400 rounded-md py-0.5 px-1.5 cursor-pointer outline-none uppercase focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="Draft">Draft</option>
                        <option value="Terkirim">Kirim</option>
                        <option value="Diterima">Terima</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => printReferralPdf(ref)}
                        className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-blue-600 transition cursor-pointer"
                        title="Unduh / Cetak Surat Rujukan PDF"
                      >
                        <Printer className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleOpenEdit(ref)}
                        className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer"
                        title="Edit Rujukan"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleDeleteReferral(ref.id!, ref.noRujukan)}
                        className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                        title="Hapus Rujukan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Form Modal */}
      <AnimatePresence>
        {showFormModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-2xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto text-xs font-semibold"
            >
              <h3 className="text-base font-black text-slate-900 dark:text-white font-display mb-1">
                {editTarget ? 'Edit Surat Rujukan Pasien' : 'Buat Surat Rujukan Pasien Baru'}
              </h3>
              <p className="text-xs text-slate-400 mb-5 font-medium">Buat dokumen rujukan standar kualifikasi pelayanan kesehatan tingkat lanjutan.</p>

              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 rounded-xl text-rose-700 text-[11px] font-semibold mb-4">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-slate-600 dark:text-slate-300">
                {/* Patient Information Section */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-2xl space-y-3">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">I. Identitas Demografi Pasien</span>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Nama Pasien *</label>
                      <input
                        type="text"
                        value={namaPasien}
                        onChange={(e) => setNamaPasien(e.target.value)}
                        placeholder="Randi Setiawan"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">NIK (Nomor Induk Kependudukan)</label>
                      <input
                        type="text"
                        value={nik}
                        onChange={(e) => setNik(e.target.value)}
                        placeholder="3273123456780001"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Umur Pasien (Tahun) *</label>
                      <input
                        type="number"
                        value={umur || ''}
                        onChange={(e) => setUmur(parseInt(e.target.value) || 0)}
                        placeholder="24"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Jenis Kelamin *</label>
                      <select
                        value={jenisKelamin}
                        onChange={(e: any) => setJenisKelamin(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Alamat Lengkap *</label>
                    <textarea
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Jl. Sukasenang No. 12, Bandung, Jawa Barat"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs h-16 resize-none focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>
                </div>

                {/* Medical & Diagnostic */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-2xl space-y-3">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">II. Analisis Kesehatan &amp; Diagnostik</span>
                  
                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Hasil Pemeriksaan Klinis Gigi &amp; Mulut *</label>
                    <textarea
                      value={hasilPemeriksaan}
                      onChange={(e) => setHasilPemeriksaan(e.target.value)}
                      placeholder="Ditemukan karies gigi profun pada gigi 36, indeks OHI-S buruk (2.8) dengan akumulasi kalkulus parah..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs h-16 resize-none focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Diagnosis Klinis Utama *</label>
                    <input
                      type="text"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="Karies Gigi Profunda / Pulpitis Irreversible"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>
                </div>

                {/* Destination & Action */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-2xl space-y-3">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">III. Alasan &amp; Instansi Tujuan</span>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Fasilitas Kesehatan Tujuan *</label>
                      <input
                        type="text"
                        value={tujuanRujukan}
                        onChange={(e) => setTujuanRujukan(e.target.value)}
                        placeholder="Puskesmas Garuda / RSGM Unpad"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Tingkat Prioritas Rujukan</label>
                      <select
                        value={prioritas}
                        onChange={(e: any) => setPrioritas(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="Normal">Normal</option>
                        <option value="Mendesak">Mendesak (Urgent)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Alasan Melakukan Rujukan *</label>
                    <input
                      type="text"
                      value={alasanRujukan}
                      onChange={(e) => setAlasanRujukan(e.target.value)}
                      placeholder="Keterbatasan alat restorasi dental tingkat lanjut dan butuh penanganan endodontik."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Dokumen Status</label>
                      <select
                        value={status}
                        onChange={(e: any) => setStatus(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="Draft">Draft</option>
                        <option value="Terkirim">Terkirim</option>
                        <option value="Diterima">Diterima</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Catatan Tambahan</label>
                      <input
                        type="text"
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Pasien bersedia dirujuk hari ini"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Form Buttons */}
                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition cursor-pointer text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition cursor-pointer text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/10"
                  >
                    {formLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <FilePlus className="w-3.5 h-3.5 text-blue-200" />
                        <span>{editTarget ? 'Simpan Rujukan' : 'Terbitkan Rujukan'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
