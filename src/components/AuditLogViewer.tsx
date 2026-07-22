import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { AuditLog } from '../types';
import { 
  History, 
  Search, 
  Filter, 
  Calendar, 
  Download, 
  FileSpreadsheet, 
  FileText, 
  CheckCircle, 
  XCircle, 
  Computer, 
  Globe, 
  ArrowUpDown,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { motion } from 'motion/react';
import { logActivity } from '../lib/auditService';

export default function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [activityFilter, setActivityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  // Fetch real-time logs
  useEffect(() => {
    const q = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsData: AuditLog[] = [];
      snapshot.forEach((doc) => {
        logsData.push({ id: doc.id, ...doc.data() } as AuditLog);
      });
      setLogs(logsData);
      setLoading(false);
    }, (error) => {
      console.error("Gagal memuat log audit:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Compute filters
  const filteredLogs = logs.filter((log) => {
    const matchesSearch = 
      log.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesActivity = activityFilter ? log.activity === activityFilter : true;
    const matchesStatus = statusFilter ? log.status === statusFilter : true;
    const matchesUser = userFilter ? log.userEmail === userFilter : true;

    // Date range check
    let matchesDate = true;
    if (dateStart) {
      matchesDate = matchesDate && new Date(log.timestamp) >= new Date(dateStart + 'T00:00:00');
    }
    if (dateEnd) {
      matchesDate = matchesDate && new Date(log.timestamp) <= new Date(dateEnd + 'T23:59:59');
    }

    return matchesSearch && matchesActivity && matchesStatus && matchesUser && matchesDate;
  });

  // Unique lists for dropdown filters
  const uniqueUsers = Array.from(new Set(logs.map(log => log.userEmail))).filter(Boolean);

  // Export functions
  const triggerExcelExport = async () => {
    try {
      const exportData = filteredLogs.map((l) => ({
        Waktu: new Date(l.timestamp).toLocaleString('id-ID'),
        Nama: l.userName,
        Email: l.userEmail,
        Role: l.userRole,
        Aktivitas: l.activity.replace('_', ' ').toUpperCase(),
        Detail: l.details,
        Status: l.status.toUpperCase(),
        IP_Address: l.ipAddress || '127.0.0.1',
        Perangkat: l.device || 'Browser'
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Audit Logs');
      XLSX.writeFile(wb, `Audit_Logs_DentaSync_${new Date().toISOString().slice(0, 10)}.xlsx`);

      await logActivity(null, 'ekspor_laporan', 'Mengekspor Log Audit ke Excel', 'berhasil');
    } catch (err: any) {
      console.error(err);
    }
  };

  const triggerPdfExport = async () => {
    try {
      const doc = new jsPDF();
      doc.setFillColor(37, 99, 235); // Blue 600
      doc.rect(0, 0, 210, 35, 'F');

      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text('DENTASYNC PRO - LAPORAN LOG AUDIT AKTIVITAS', 14, 15);
      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.text(`Waktu Cetak: ${new Date().toLocaleString('id-ID')}`, 14, 22);
      doc.text(`Total Baris Aktivitas: ${filteredLogs.length}`, 14, 27);
      
      doc.setTextColor(30, 41, 59);
      let y = 43;
      filteredLogs.slice(0, 45).forEach((l, index) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(8);
        doc.text(`${index + 1}. [${new Date(l.timestamp).toLocaleString('id-ID')}] - ${l.userName} (${l.userRole.replace('_', ' ').toUpperCase()})`, 14, y);
        doc.setFont('Helvetica', 'normal');
        doc.text(`Aktivitas: ${l.activity.toUpperCase()} | Status: ${l.status.toUpperCase()}`, 14, y + 4.5);
        
        // Wrap detail text
        const splitDetail = doc.splitTextToSize(`Detail: ${l.details}`, 180);
        doc.text(splitDetail, 14, y + 9);
        
        doc.text(`Koneksi: IP ${l.ipAddress || '127.0.0.1'} | ${l.device || 'Browser'}`, 14, y + 13.5);
        doc.setDrawColor(240);
        doc.line(14, y + 16, 196, y + 16);
        y += 21;
      });

      doc.save(`Audit_Logs_DentaSync_${new Date().toISOString().slice(0, 10)}.pdf`);
      await logActivity(null, 'ekspor_laporan', 'Mengekspor Log Audit ke PDF', 'berhasil');
    } catch (err: any) {
      console.error(err);
    }
  };

  const getActivityBadge = (act: string) => {
    const map: Record<string, string> = {
      login: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      logout: 'bg-rose-50 text-rose-700 border-rose-100',
      tambah_data: 'bg-blue-50 text-blue-700 border-blue-100',
      edit_data: 'bg-indigo-50 text-indigo-700 border-indigo-100',
      hapus_data: 'bg-red-50 text-red-700 border-red-100',
      ekspor_laporan: 'bg-purple-50 text-purple-700 border-purple-100',
      impor_data: 'bg-amber-50 text-amber-700 border-amber-100',
      backup: 'bg-blue-50 text-blue-700 border-blue-100',
      restore: 'bg-sky-50 text-sky-700 border-sky-100',
      reset_password: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-100',
      verifikasi_email: 'bg-cyan-50 text-cyan-700 border-cyan-100',
      perubahan_pengaturan: 'bg-slate-50 text-slate-700 border-slate-100',
      status_user: 'bg-orange-50 text-orange-700 border-orange-100'
    };

    const label = act.replace('_', ' ').toUpperCase();
    return (
      <span className={`px-2 py-0.5 text-[9px] font-black rounded-md border uppercase tracking-wider ${map[act] || 'bg-slate-50 text-slate-600 border-slate-100'}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="space-y-6" id="audit-log-viewer">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/30 rounded-xl flex items-center justify-center text-blue-600 dark:text-blue-400">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-800 dark:text-white font-display">Log Audit Aktivitas</h3>
            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Lacak seluruh aktivitas keamanan dan modifikasi data secara real-time</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={triggerExcelExport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/40 dark:text-emerald-400 text-xs font-bold rounded-xl border border-emerald-100 dark:border-emerald-900/40 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Ekspor Excel</span>
          </button>

          <button
            onClick={triggerPdfExport}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/20 dark:hover:bg-blue-900/40 dark:text-blue-400 text-xs font-bold rounded-xl border border-blue-100 dark:border-blue-900/40 transition cursor-pointer"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </div>

      {/* Filters Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
        <h4 className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Filter Pencarian Log</h4>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-slate-400" />
            </span>
            <input
              type="text"
              placeholder="Cari user, email, detail..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-600/20 focus:border-rose-600 transition"
            />
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Filter className="w-4 h-4 text-slate-400" />
            </span>
            <select
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              <option value="">Semua Aktivitas</option>
              <option value="login">Masuk (Login)</option>
              <option value="logout">Keluar (Logout)</option>
              <option value="tambah_data">Tambah Data</option>
              <option value="edit_data">Ubah Data (Edit)</option>
              <option value="hapus_data">Hapus Data</option>
              <option value="ekspor_laporan">Ekspor Laporan</option>
              <option value="impor_data">Impor Data</option>
              <option value="backup">Pencadangan (Backup)</option>
              <option value="restore">Pemulihan (Restore)</option>
              <option value="reset_password">Reset Sandi</option>
              <option value="verifikasi_email">Verifikasi Email</option>
              <option value="perubahan_pengaturan">Ubah Pengaturan</option>
              <option value="status_user">Status User</option>
            </select>
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <CheckCircle className="w-4 h-4 text-slate-400" />
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="berhasil">Berhasil</option>
              <option value="gagal">Gagal</option>
            </select>
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Globe className="w-4 h-4 text-slate-400" />
            </span>
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              <option value="">Semua Email</option>
              {uniqueUsers.map((email, idx) => (
                <option key={idx} value={email}>{email}</option>
              ))}
            </select>
          </div>

          <div className="relative flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider shrink-0 mr-1.5">Mulai:</span>
            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="w-full bg-transparent border-none text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            />
          </div>

          <div className="relative flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider shrink-0 mr-1.5">Selesai:</span>
            <input
              type="date"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
              className="w-full bg-transparent border-none text-[11px] text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Logs List Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-xs overflow-x-auto" id="logs-table-wrapper">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <RefreshCw className="w-8 h-8 text-rose-600 animate-spin" />
            <p className="text-xs text-slate-400 font-bold mt-2">Memuat basis log aktivitas...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
            <p className="text-xs font-bold">Tidak ada aktivitas yang ditemukan berdasarkan kriteria filter.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Pengguna / Role</th>
                <th className="py-3 px-4">Aktivitas</th>
                <th className="py-3 px-4">Detail Aktivitas</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Koneksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-xs">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </td>

                  <td className="py-3.5 px-4 min-w-40">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800 dark:text-white block">{log.userName}</span>
                      <span className="text-[10px] text-slate-400 font-bold block">{log.userEmail}</span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {getActivityBadge(log.activity)}
                  </td>

                  <td className="py-3.5 px-4 max-w-sm">
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed break-words">{log.details}</p>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span className={`inline-flex items-center justify-center p-1 rounded-full ${log.status === 'berhasil' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`} title={log.status.toUpperCase()}>
                      {log.status === 'berhasil' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-[10px] font-mono text-slate-400">
                    <div className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5 text-slate-300" /> {log.ipAddress || '127.0.0.1'}</span>
                      <span className="flex items-center gap-1"><Computer className="w-3.5 h-3.5 text-slate-300" /> {log.device || 'Browser'}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
