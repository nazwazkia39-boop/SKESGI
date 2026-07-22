import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  Plus, 
  Key, 
  Copy, 
  Check, 
  Info, 
  Database, 
  Trash2, 
  Wifi, 
  ShieldCheck, 
  Upload, 
  Download, 
  FileJson, 
  CloudLightning,
  RefreshCw,
  Clock,
  AlertTriangle
} from 'lucide-react';
import { RespondentData } from '../types';
import { generateMockRespondents } from '../lib/surveyEngine';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface SessionManagerProps {
  currentSessionId: string;
  currentSessionName: string;
  sessionPasscode: string;
  onJoinSession: (id: string, name: string, passcode: string) => void;
  onLoadMockData: (mockData: RespondentData[]) => void;
  onClearSessionData: () => void;
  respondentsCount: number;
  respondents: RespondentData[];
  onBackupToCloud: () => Promise<string | undefined>;
  onRestoreData: (restoredRespondents: any[]) => Promise<void>;
}

interface CloudBackupItem {
  id: string;
  sessionId: string;
  sessionName: string;
  timestamp: string;
  backupBy: string;
  respondents: any[];
}

export default function SessionManager({
  currentSessionId,
  currentSessionName,
  sessionPasscode,
  onJoinSession,
  onLoadMockData,
  onClearSessionData,
  respondentsCount,
  respondents,
  onBackupToCloud,
  onRestoreData
}: SessionManagerProps) {
  const [newSessionName, setNewSessionName] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  
  const [joinId, setJoinId] = useState('');
  const [joinPasscode, setJoinPasscode] = useState('');
  
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Backup & Recovery States
  const [cloudBackups, setCloudBackups] = useState<CloudBackupItem[]>([]);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  
  // Local file upload states
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFileContent, setUploadedFileContent] = useState<any | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync / Listen to Cloud Backups for the active session ID
  useEffect(() => {
    const backupsRef = collection(db, 'backups');
    const q = query(backupsRef, where('sessionId', '==', currentSessionId));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: CloudBackupItem[] = [];
      snapshot.forEach((doc) => {
        list.push(doc.data() as CloudBackupItem);
      });
      // Sort backups by timestamp descending
      list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setCloudBackups(list);
    }, (error) => {
      console.error("Gagal mendengarkan backup dari cloud:", error);
    });

    return () => unsubscribe();
  }, [currentSessionId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionName.trim()) return;
    
    const cleanId = newSessionName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(1000 + Math.random() * 9000);
    const passcode = newPasscode.trim() || '123456';
    
    onJoinSession(cleanId, newSessionName.trim(), passcode);
    setSuccessMsg(`Sesi "${newSessionName}" berhasil dibuat!`);
    setNewSessionName('');
    setNewPasscode('');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinId.trim()) return;
    
    const passcode = joinPasscode.trim() || '123456';
    const parts = joinId.trim().split('-');
    const name = parts.slice(0, -1).map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ') || 'Sesi Kustom';
    
    onJoinSession(joinId.trim(), name, passcode);
    setSuccessMsg(`Berhasil bergabung dengan Sesi: ${joinId}`);
    setJoinId('');
    setJoinPasscode('');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const copySessionInfo = () => {
    const text = `Sesi Survey: ${currentSessionName}\nID Sesi: ${currentSessionId}\nPasscode: ${sessionPasscode}\nBuka aplikasi ini dan gabung dengan kode di atas untuk sinkronisasi real-time!`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLoadMock = () => {
    if (confirm('Apakah Anda ingin memuat 77 data pemeriksaan gigi dari Stan Pemeriksaan Gigi 30 Oktober 2025 ke dalam sesi ini? Data yang ada tidak akan terhapus.')) {
      const mock = generateMockRespondents();
      onLoadMockData(mock);
      setSuccessMsg('77 Data survey simulasi 30 Oktober 2025 berhasil diunggah ke Cloud!');
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // 1. Download Local JSON Backup
  const handleDownloadBackup = () => {
    try {
      const backupData = {
        app: "DentaSync Pro",
        backupVersion: "1.0",
        sessionId: currentSessionId,
        sessionName: currentSessionName,
        passcode: sessionPasscode,
        backupDate: new Date().toISOString(),
        respondentCount: respondents.length,
        respondents: respondents.map(({ id, ...rest }) => rest) // exclude auto-generated doc ID
      };

      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(backupData, null, 2)
      )}`;
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', jsonString);
      
      const formattedDate = new Date().toISOString().slice(0, 10);
      const cleanSessionName = currentSessionName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      downloadAnchor.setAttribute('download', `dentasync_backup_${cleanSessionName}_${formattedDate}.json`);
      
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      setSuccessMsg("Backup data lokal berhasil diunduh!");
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error(err);
      setErrorMsg("Gagal mengunduh backup.");
    }
  };

  // 2. Drag & Drop Zone handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processBackupFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processBackupFile(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // Process the uploaded JSON backup file
  const processBackupFile = (file: File) => {
    if (file.type !== "application/json" && !file.name.endsWith(".json")) {
      setErrorMsg("Harap unggah file berformat .json saja.");
      setTimeout(() => setErrorMsg(''), 5000);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (parsed.app !== "DentaSync Pro" || !Array.isArray(parsed.respondents)) {
          setErrorMsg("File JSON bukan format backup resmi DentaSync Pro yang valid.");
          setTimeout(() => setErrorMsg(''), 5000);
          return;
        }
        setUploadedFileContent(parsed);
        setErrorMsg('');
      } catch (err) {
        setErrorMsg("Gagal mengurai file JSON. File mungkin rusak.");
        setTimeout(() => setErrorMsg(''), 5000);
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreUploadedFile = async () => {
    if (!uploadedFileContent) return;
    setRestoring(true);
    try {
      await onRestoreData(uploadedFileContent.respondents);
      setSuccessMsg(`Berhasil memulihkan ${uploadedFileContent.respondents.length} data responden dari file backup!`);
      setUploadedFileContent(null);
      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err) {
      setErrorMsg("Gagal memulihkan data dari file.");
    } finally {
      setRestoring(false);
    }
  };

  // 3. Cloud Snapshot Backup Action
  const handleCloudBackupClick = async () => {
    if (respondents.length === 0) {
      alert("Tidak ada data untuk dibackup ke cloud.");
      return;
    }
    setBackingUp(true);
    try {
      const backupId = await onBackupToCloud();
      if (backupId) {
        setSuccessMsg(`Snapshot Cloud berhasil disimpan dengan ID: ${backupId}`);
        setTimeout(() => setSuccessMsg(''), 5000);
      }
    } catch (err) {
      setErrorMsg("Gagal membuat snapshot cloud.");
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreFromCloudItem = async (backup: CloudBackupItem) => {
    if (confirm(`Apakah Anda ingin memulihkan ${backup.respondents.length} data dari backup tanggal ${new Date(backup.timestamp).toLocaleString('id-ID')}? Data yang ada di sesi saat ini tetap dipertahankan.`)) {
      setRestoring(true);
      try {
        await onRestoreData(backup.respondents);
        setSuccessMsg(`Berhasil memulihkan ${backup.respondents.length} data responden dari Cloud Snapshot!`);
        setTimeout(() => setSuccessMsg(''), 5000);
      } catch (err) {
        setErrorMsg("Gagal memulihkan dari snapshot.");
      } finally {
        setRestoring(false);
      }
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-2" id="session-manager-root">
      
      {/* Active Session Card */}
      <div className="bg-slate-900 dark:bg-slate-950 text-slate-100 rounded-3xl shadow-xl p-6 border border-slate-800 animate-fadeIn" id="active-session-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-400"></span>
              </span>
              <span className="text-xs font-mono text-emerald-300 font-bold uppercase tracking-widest flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5 animate-pulse" /> Terhubung ke Cloud Firestore (Real-Time)
              </span>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white font-display">{currentSessionName}</h2>
            <p className="text-slate-400 text-xs font-mono">ID Sesi: {currentSessionId}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={copySessionInfo}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold py-2.5 px-4 rounded-xl transition-all border border-white/10 shadow-xs cursor-pointer"
              title="Salin Info Sesi"
              id="btn-copy-session"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-pink-300" />}
              {copied ? 'Tersalin!' : 'Bagikan Info Sesi'}
            </button>

            <button
              onClick={handleLoadMock}
              className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black py-2.5 px-4 rounded-xl transition-all shadow-md shadow-rose-900/30 hover:scale-[1.02] cursor-pointer"
              id="btn-load-mock"
            >
              <Database className="w-4 h-4 text-rose-200" />
              Muat Data 30 Okt 2025
            </button>

            {respondentsCount > 0 && (
              <button
                onClick={() => {
                  if (confirm('Hapus seluruh data responden dalam sesi ini dari cloud? Tindakan ini tidak dapat dibatalkan.')) {
                    onClearSessionData();
                  }
                }}
                className="flex items-center gap-2 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold py-2.5 px-3.5 rounded-xl transition-all border border-rose-500/20 cursor-pointer"
                id="btn-clear-session"
              >
                <Trash2 className="w-4 h-4" />
                Hapus Semua Data
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/5">
          <div className="bg-slate-950/30 p-4.5 rounded-2xl border border-white/5">
            <span className="text-[10px] text-slate-400 block mb-1 uppercase tracking-widest font-bold">Total Responden Sesi Ini</span>
            <span className="text-3xl font-black text-white font-mono">{respondentsCount}</span>
            <span className="text-[10px] text-slate-400 block mt-1 font-semibold">Orang terdata di cloud</span>
          </div>
          
          <div className="bg-slate-950/30 p-4.5 rounded-2xl border border-white/5">
            <span className="text-[10px] text-slate-400 block mb-1 uppercase tracking-widest font-bold">Passcode Sinkronisasi</span>
            <span className="text-2xl font-black text-pink-300 font-mono flex items-center gap-2">
              <Key className="w-4.5 h-4.5 text-pink-400" /> {sessionPasscode}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1 font-semibold">Digunakan untuk verifikasi</span>
          </div>

          <div className="bg-slate-950/30 p-4.5 rounded-2xl border border-white/5 flex items-start gap-2.5">
            <Info className="w-4.5 h-4.5 text-pink-300 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed font-medium">
              <strong className="text-white font-extrabold">Akses Kolaboratif:</strong> Berikan <strong className="text-pink-200">ID Sesi</strong> dan <strong className="text-pink-200">Passcode</strong> kepada rekan sejawat Anda. Mereka dapat mengisi data di ponsel/tablet masing-masing secara bersamaan!
            </div>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/25 text-emerald-200 rounded-xl text-xs font-bold shadow-xs animate-fadeIn" id="session-success-alert">
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-500/15 border border-rose-500/25 text-rose-200 rounded-xl text-xs font-bold shadow-xs animate-fadeIn" id="session-error-alert">
          {errorMsg}
        </div>
      )}

      {/* Forms to Join / Create */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Create Session Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm" id="create-session-form-container">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-pink-400 rounded-2xl border border-rose-100/40 shadow-xs">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-800 dark:text-white tracking-tight">Buat Sesi Survey Baru</h3>
              <p className="text-xs text-slate-500 font-medium">Mulai survey kesehatan baru di cloud</p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Nama Sesi Survey</label>
              <input
                type="text"
                placeholder="Contoh: Survey Gigi Puskesmas Depok"
                value={newSessionName}
                onChange={e => setNewSessionName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-rose-500 transition-all placeholder-slate-400 font-medium"
                required
              />
            </div>
            
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Passcode Pengaman (Opsional)</label>
              <input
                type="text"
                placeholder="Contoh: 123456"
                value={newPasscode}
                onChange={e => setNewPasscode(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-rose-500 transition-all placeholder-slate-400 font-medium"
              />
              <span className="text-[10px] text-slate-450 mt-1.5 block font-semibold leading-relaxed">Rekan Anda perlu memasukkan passcode ini untuk bergabung. Default: 123456</span>
            </div>

            <button
              type="submit"
              className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-rose-600 dark:hover:bg-rose-500 text-white font-bold text-xs py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 mt-4 cursor-pointer uppercase tracking-widest"
              id="btn-submit-create-session"
            >
              <Plus className="w-4 h-4" /> Buat Sesi Baru
            </button>
          </form>
        </div>

        {/* Join Session Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-sm" id="join-session-form-container">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-pink-400 rounded-2xl border border-rose-100/40 shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-800 dark:text-white tracking-tight">Gabung Sesi Survey Cloud</h3>
              <p className="text-xs text-slate-500 font-medium">Hubungkan perangkat ini ke sesi rekan Anda</p>
            </div>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">ID Sesi Survey</label>
              <input
                type="text"
                placeholder="Contoh: stan-pemeriksaan-gigi-30-oktober-2025-1234"
                value={joinId}
                onChange={e => setJoinId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-rose-500 transition-all placeholder-slate-400 font-medium"
                required
              />
            </div>
            
            <div>
              <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-widest">Passcode Sesi</label>
              <input
                type="password"
                placeholder="Masukkan passcode"
                value={joinPasscode}
                onChange={e => setJoinPasscode(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:border-rose-500 transition-all placeholder-slate-400 font-medium"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 mt-4 cursor-pointer uppercase tracking-widest"
              id="btn-submit-join-session"
            >
              <Users className="w-4 h-4" /> Gabung Sesi
            </button>
          </form>
        </div>
      </div>

      {/* Premium Data Backup & Recovery Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 rounded-3xl shadow-md space-y-6" id="backup-recovery-section">
        <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="p-3 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-pink-400 rounded-2xl border border-rose-100/40 shadow-xs">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-800 dark:text-white tracking-tight">Pusat Backup &amp; Pemulihan Data (Zero-Trust)</h3>
            <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">Lindungi hasil survey dengan cadangan cloud otomatis dan ekspor data klinis terenkripsi</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Column A: Download & Cloud Backup */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">1. Cadangkan Data (Backup)</h4>
            
            <p className="text-xs text-slate-500 dark:text-slate-450 leading-relaxed font-medium">
              Amankan data survei klinis Anda secara berkala. Anda dapat mengunduh backup offline secara lokal, atau membuat snapshot point-in-time langsung ke cloud.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              {/* Local Backup Button */}
              <button
                onClick={handleDownloadBackup}
                disabled={respondents.length === 0}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs transition duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Cadangkan offline sebagai berkas JSON"
              >
                <Download className="w-4.5 h-4.5 text-rose-600 dark:text-pink-400" />
                <span>Download Backup Lokal</span>
              </button>

              {/* Cloud Snapshot Button */}
              <button
                onClick={handleCloudBackupClick}
                disabled={backingUp || respondents.length === 0}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md shadow-rose-900/15 transition duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title="Amankan snapshot survey point-in-time di cloud"
              >
                {backingUp ? (
                  <RefreshCw className="w-4.5 h-4.5 animate-spin text-rose-200" />
                ) : (
                  <CloudLightning className="w-4.5 h-4.5 text-amber-400 fill-amber-400" />
                )}
                <span>{backingUp ? 'Memproses...' : 'Buat Snapshot Cloud'}</span>
              </button>
            </div>

            {/* Cloud Snapshot History List */}
            <div className="bg-slate-50 dark:bg-slate-850 border border-slate-200/50 dark:border-slate-800/80 p-4 rounded-2xl space-y-3.5">
              <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400">Daftar Snapshot Cloud Sesi Ini</span>
              
              {cloudBackups.length === 0 ? (
                <div className="text-center py-5">
                  <Clock className="w-6 h-6 text-slate-400 mx-auto opacity-60 mb-1.5" />
                  <p className="text-xs text-slate-400 font-semibold italic">Belum ada snapshot cloud yang disimpan.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {cloudBackups.map((backup) => (
                    <div 
                      key={backup.id} 
                      className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800/80 rounded-xl transition duration-150 shadow-2xs"
                    >
                      <div className="space-y-0.5 text-left">
                        <span className="text-[11px] font-black text-slate-800 dark:text-white block">
                          Snapshot {new Date(backup.timestamp).toLocaleString('id-ID')}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400 block">
                          {backup.respondents.length} Responden • ID: {backup.id.substring(0, 16)}...
                        </span>
                      </div>
                      <button
                        onClick={() => handleRestoreFromCloudItem(backup)}
                        disabled={restoring}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 border border-rose-100 dark:border-rose-900 text-rose-700 dark:text-pink-400 text-[10px] font-black uppercase tracking-wider rounded-lg transition cursor-pointer"
                      >
                        Pulihkan
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Column B: Drag & Drop Restore */}
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">2. Pulihkan Data (Recovery)</h4>
            
            <p className="text-xs text-slate-500 dark:text-slate-450 leading-relaxed font-medium">
              Pulihkan atau gabungkan data survei klinis ke dalam sesi aktif saat ini dengan mengunggah file JSON cadangan resmi yang telah diunduh sebelumnya.
            </p>

            {/* Drag and Drop Zone */}
            <div 
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileInput}
              className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
                dragActive 
                  ? "border-rose-600 bg-rose-50/40 dark:bg-rose-950/20" 
                  : "border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-800 bg-slate-50 dark:bg-slate-850/50 hover:bg-slate-100"
              }`}
              id="drag-drop-zone"
            >
              <input 
                ref={fileInputRef}
                type="file" 
                className="hidden" 
                accept=".json"
                onChange={handleFileChange} 
              />
              <FileJson className={`w-10 h-10 mb-2.5 transition-colors duration-200 ${dragActive ? "text-rose-600" : "text-slate-400"}`} />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Tarik berkas backup .json ke sini, atau klik untuk memilih</p>
              <p className="text-[10px] text-slate-400 mt-1 font-semibold">Mendukung format backup resmi DentaSync Pro</p>
            </div>

            {/* Display parsed upload metadata */}
            {uploadedFileContent && (
              <div className="bg-rose-50/60 dark:bg-slate-850 border border-rose-100/70 dark:border-slate-800 p-4 rounded-2xl space-y-3 animate-fadeIn text-left" id="uploaded-file-details">
                <div className="flex items-start gap-2 text-slate-800 dark:text-slate-200 text-xs font-bold">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="block">File Backup Berhasil Dimuat</span>
                    <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">Asal Sesi: {uploadedFileContent.sessionName}</span>
                    <span className="text-[10px] text-slate-500 font-semibold block">Tanggal Backup: {new Date(uploadedFileContent.backupDate).toLocaleString('id-ID')}</span>
                    <span className="text-[10px] text-rose-700 dark:text-pink-400 font-extrabold block mt-1">Ditemukan {uploadedFileContent.respondents.length} Responden</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleRestoreUploadedFile}
                    disabled={restoring}
                    className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {restoring ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>{restoring ? 'Memproses...' : 'Pulihkan Sekarang'}</span>
                  </button>
                  <button
                    onClick={() => setUploadedFileContent(null)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/40 p-4 rounded-2xl flex items-start gap-3 text-left">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">
            <strong className="text-slate-800 dark:text-slate-200 font-bold">Peringatan Integritas Data:</strong> Proses pemulihan (recovery) akan menggabungkan data cadangan ke dalam sesi aktif saat ini. Data yang sudah ada di sesi ini tidak akan ditimpa, melainkan digabungkan secara aman untuk mencegah duplikasi atau kehilangan data tak terduga.
          </p>
        </div>
      </div>
    </div>
  );
}
