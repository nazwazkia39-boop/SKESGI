import React, { useState, useEffect, useRef } from 'react';
import { 
  FileSpreadsheet, 
  FileDown, 
  TrendingUp, 
  PlusCircle, 
  Plus,
  TableProperties, 
  CloudSun, 
  Sparkles,
  Users,
  UserPlus,
  UserCheck,
  FileText,
  Download,
  Lock,
  Settings,
  HelpCircle,
  LogOut,
  User as UserIcon,
  Moon,
  Sun,
  ShieldCheck,
  History,
  FileSignature,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Activity,
  ClipboardList,
  FolderLock,
  GitCompare
} from 'lucide-react';
import { collection, doc, addDoc, onSnapshot, query, deleteDoc, getDocs, writeBatch, setDoc, updateDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { RespondentData, UserProfile, PlaqueAnalysisResult } from './types';
import { motion, AnimatePresence } from 'motion/react';
import { exportToExcel, exportToPdf, generateMockRespondents } from './lib/surveyEngine';
import { DUMMY_RESPONDENTS_100 } from './data/dummyRespondents';
import { seedSuperAdmin, getUserProfile } from './lib/authService';
import { logActivity } from './lib/auditService';

// Subcomponents
import Dashboard from './components/Dashboard';
import DentalForm from './components/DentalForm';
import RespondentsList from './components/RespondentsList';
import SessionManager from './components/SessionManager';
import Login from './components/Login';
import UserManagement from './components/UserManagement';
import AuditLogViewer from './components/AuditLogViewer';
import ReferralSystem from './components/ReferralSystem';
import RespondentHistory from './components/RespondentHistory';
import StatistikView from './components/StatistikView';
import BivariateAnalysisView from './components/BivariateAnalysisView';
import AIPlakDetectorView from './components/AIPlakDetectorView';
import NormalityTestView from './components/NormalityTestView';

// Extra Views for Restructured Menus
import {
  MaterialIcon,
  PemeriksaanHub,
  InformedConsentManager,
  ProgressPemeriksaan,
  TambahRespondenQuick,
  LaporanDetail,
  GrafikStatistikFull,
  EksporDataHub,
  RolePenggunaView,
  HakAksesView,
  ProfilSettingView,
  TemaSettingView,
  BahasaSettingView,
  NotifikasiSettingView,
  PanduanPenggunaanView,
  FAQView,
  TentangAplikasiView,
  AksesTerbatasView,
  KeamananSettingView,
  IdentitasAplikasiView,
  PengaturanSistemView
} from './components/ExtraViews';

const navigationConfig = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    submenus: []
  },
  {
    id: 'survei_pemeriksaan',
    label: 'Form Pemeriksaan',
    icon: 'assignment',
    submenus: []
  },
  {
    id: 'deteksi_plak',
    label: 'AI Plak Detektor',
    icon: 'center_focus_strong',
    submenus: []
  },
  {
    id: 'data_pasien',
    label: 'Data Pasien',
    icon: 'groups',
    submenus: []
  },
  {
    id: 'laporan_analitik',
    label: 'Laporan & Ekspor',
    icon: 'query_stats',
    submenus: [
      { id: 'analisis_deskriptif', label: 'Analisis Deskriptif', icon: 'analytics' },
      { id: 'analisis_bivariat', label: 'Analisis Bivariat', icon: 'compare_arrows' },
      { id: 'uji_normalitas', label: 'Uji Normalitas Data', icon: 'area_chart' },
      { id: 'laporan', label: 'Laporan Detail', icon: 'assessment' },
      { id: 'ekspor_data', label: 'Ekspor Data', icon: 'file_download' }
    ]
  },
  {
    id: 'pengaturan_layanan',
    label: 'Pengaturan',
    icon: 'settings',
    submenus: []
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'input' | 'data' | 'referrals' | 'cloud' | 'users' | 'audit_logs' | 'history'>('dashboard');
  
  // Navigation State
  const [activeMenu, setActiveMenu] = useState<string>('dashboard');
  const [activeSubmenu, setActiveSubmenu] = useState<string>('');
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    dashboard: true,
    data_pasien: false,
    laporan_analitik: false,
    pengaturan_layanan: false
  });
  
  // Auth state
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Dark Mode State
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('dentasync_dark_mode') === 'true';
  });

  // Sidebar collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('dentasync_sidebar_collapsed') === 'true';
  });

  // Mobile menu drawer open state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Session Configuration
  const [currentSessionId, setCurrentSessionId] = useState('stan-pemeriksaan-gigi-30-oktober-2025');
  const [currentSessionName, setCurrentSessionName] = useState('Stan Pemeriksaan Gigi 30 Oktober 2025');
  const [sessionPasscode, setSessionPasscode] = useState('123456');
  
  const [respondents, setRespondents] = useState<RespondentData[]>([]);
  const [loading, setLoading] = useState(true);

  // Inactivity Logout Timer (60 Minutes)
  const inactivityTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const INACTIVITY_TIME = 60 * 60 * 1000; // 60 Minutes in ms

  // Reset inactivity timer on any user activity
  const resetInactivityTimer = () => {
    if (inactivityTimeoutRef.current) {
      clearTimeout(inactivityTimeoutRef.current);
    }
    
    inactivityTimeoutRef.current = setTimeout(() => {
      triggerAutoLogout();
    }, INACTIVITY_TIME);
  };

  const triggerAutoLogout = async () => {
    if (currentUser) {
      await logActivity(
        currentUser,
        'logout',
        'Keluar otomatis dari aplikasi karena tidak ada aktivitas selama 60 menit (Session Timeout)',
        'berhasil'
      );
      localStorage.removeItem('dentasync_bypassed_user');
      await signOut(auth);
      setCurrentUser(null);
      alert('Sesi Anda telah berakhir secara otomatis karena tidak ada aktivitas selama 60 menit demi menjaga keamanan data.');
    }
  };

  // Add event listeners for user activity tracking
  useEffect(() => {
    if (currentUser) {
      resetInactivityTimer();
      const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
      
      const handleUserActivity = () => {
        resetInactivityTimer();
      };

      events.forEach(evt => window.addEventListener(evt, handleUserActivity));

      return () => {
        events.forEach(evt => window.removeEventListener(evt, handleUserActivity));
        if (inactivityTimeoutRef.current) clearTimeout(inactivityTimeoutRef.current);
      };
    }
  }, [currentUser]);

  // Apply dark mode styling class
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('dentasync_dark_mode', String(darkMode));
  }, [darkMode]);

  // Persist sidebar collapsed states
  useEffect(() => {
    localStorage.setItem('dentasync_sidebar_collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // Persist dark mode preferences to cloud
  const handleToggleDarkMode = async () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    
    if (currentUser) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          preferredTheme: nextMode ? 'dark' : 'light'
        });
      } catch (e) {
        console.warn("Gagal menyimpan preferensi tema ke cloud:", e);
      }
    }
  };

  // Synchronize legacy activeTab changes to new hierarchical state
  useEffect(() => {
    if (activeTab === 'dashboard') {
      setActiveMenu('dashboard');
      setActiveSubmenu('');
    } else if (activeTab === 'input') {
      setActiveMenu('survei_pemeriksaan');
      setActiveSubmenu('input_survei');
    } else if (activeTab === 'data') {
      setActiveMenu('data_responden');
      setActiveSubmenu('daftar_responden');
    } else if (activeTab === 'referrals') {
      setActiveMenu('rujukan_pasien');
      setActiveSubmenu('daftar_rujukan');
    } else if (activeTab === 'history') {
      setActiveMenu('data_responden');
      setActiveSubmenu('riwayat_pemeriksaan');
    } else if (activeTab === 'cloud') {
      setActiveMenu('data_sistem');
      setActiveSubmenu('sinkronisasi_cloud');
    } else if (activeTab === 'users') {
      setActiveMenu('manajemen_pengguna');
      setActiveSubmenu('kelola_surveyor');
    } else if (activeTab === 'audit_logs') {
      setActiveMenu('data_sistem');
      setActiveSubmenu('audit_log');
    }
  }, [activeTab]);

  // Unified Navigation Click Handlers
  const handleMenuClick = (menuId: string) => {
    setActiveMenu(menuId);
    setMobileMenuOpen(false);
    if (menuId === 'dashboard') {
      setActiveSubmenu('dashboard');
      setActiveTab('dashboard');
    } else if (menuId === 'survei_pemeriksaan') {
      setActiveSubmenu('input_survei');
    } else if (menuId === 'data_pasien') {
      setActiveSubmenu('daftar_responden');
      setActiveTab('data');
    } else if (menuId === 'laporan_analitik') {
      setActiveSubmenu('analisis_deskriptif');
    } else if (menuId === 'pengaturan_layanan') {
      setActiveSubmenu(hasAdminAccess ? 'kelola_surveyor' : 'backup_restore');
    } else {
      setActiveSubmenu('');
    }
  };

  const handleSubmenuClick = (menuId: string, submenuId: string) => {
    setActiveMenu(menuId);
    setActiveSubmenu(submenuId);
    setMobileMenuOpen(false);

    if (submenuId === 'input_survei') {
      setActiveTab('input');
    } else if (submenuId === 'daftar_responden') {
      setActiveTab('data');
    } else if (submenuId === 'riwayat_pemeriksaan') {
      setActiveTab('history');
    } else if (submenuId === 'rujukan_baru') {
      setActiveTab('referrals');
    } else if (submenuId === 'daftar_rujukan') {
      setActiveTab('referrals');
    } else if (submenuId === 'sinkronisasi_cloud') {
      setActiveTab('cloud');
    } else if (submenuId === 'kelola_surveyor') {
      setActiveTab('users');
    } else if (submenuId === 'audit_log') {
      setActiveTab('audit_logs');
    } else if (submenuId === 'dashboard_analitik') {
      setActiveTab('dashboard');
    }
  };

  // 1. Seed Super Admin on first run
  useEffect(() => {
    const runSeeding = async () => {
      try {
        await seedSuperAdmin();
      } catch (err) {
        console.error("Gagal melakukan seeding Super Admin:", err);
      }
    };
    runSeeding();
  }, []);

  // 2. Listen to auth changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile && profile.status === 'aktif') {
          setCurrentUser(profile);
          // Apply their cloud theme preferences if available
          if ((profile as any).preferredTheme) {
            setDarkMode((profile as any).preferredTheme === 'dark');
          }
        } else {
          await signOut(auth);
          setCurrentUser(null);
        }
      } else {
        // Fallback to locally bypassed user
        const localBypass = localStorage.getItem('dentasync_bypassed_user');
        if (localBypass) {
          try {
            setCurrentUser(JSON.parse(localBypass));
          } catch (e) {
            setCurrentUser(null);
          }
        } else {
          setCurrentUser(null);
        }
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Sync to Cloud Firestore when Session ID changes
  useEffect(() => {
    setLoading(true);
    const path = `sessions/${currentSessionId}/respondents`;
    const colRef = collection(db, 'sessions', currentSessionId, 'respondents');
    const q = query(colRef);

    // Setup real-time listener with compliant error handling
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const list: RespondentData[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          ...data,
        } as RespondentData);
      });
      
      // Auto-seed dummy respondents if snapshot is empty
      if (snapshot.empty) {
        try {
          const chunkSize = 40;
          for (let i = 0; i < DUMMY_RESPONDENTS_100.length; i += chunkSize) {
            const chunk = DUMMY_RESPONDENTS_100.slice(i, i + chunkSize);
            const batch = writeBatch(db);
            chunk.forEach((item) => {
              const newDocRef = doc(colRef);
              const { id, ...payload } = item;
              batch.set(newDocRef, {
                ...payload,
                createdAt: new Date().toISOString(),
                createdBy: 'nazwazkia39@gmail.com'
              });
            });
            await batch.commit();
          }
        } catch (seedErr) {
          console.warn("Auto-seed dummy data skipped:", seedErr);
        }
      } else {
        setRespondents(list);
      }
      setLoading(false);
    }, (error) => {
      console.error("Gagal mendengarkan data dari cloud:", error);
      setLoading(false);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        // Log to console, keep app active
      }
    });

    return () => unsubscribe();
  }, [currentSessionId]);

  // Cloud Actions
  const handleSaveRespondent = async (data: Omit<RespondentData, 'id' | 'createdAt' | 'createdBy'>) => {
    const path = `sessions/${currentSessionId}/respondents`;
    try {
      const colRef = collection(db, 'sessions', currentSessionId, 'respondents');
      await addDoc(colRef, {
        ...data,
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.email || 'nazwazkia39@gmail.com'
      });
      await logActivity(currentUser, 'tambah_data', `Menambahkan responden survei baru: ${data.nama}`, 'berhasil');
    } catch (err) {
      console.error("Gagal menyimpan responden:", err);
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSeed20Respondents = async () => {
    await handleLoadMockData(DUMMY_RESPONDENTS_100);
  };

  const handleDeleteRespondent = async (id: string) => {
    const path = `sessions/${currentSessionId}/respondents/${id}`;
    try {
      const docRef = doc(db, 'sessions', currentSessionId, 'respondents', id);
      await deleteDoc(docRef);
      await logActivity(currentUser, 'hapus_data', `Menghapus data responden ID ${id}`, 'berhasil');
    } catch (err) {
      console.error("Gagal menghapus responden:", err);
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAttachPlaqueAnalysis = async (respondentId: string, plaqueAnalysis: PlaqueAnalysisResult) => {
    const path = `sessions/${currentSessionId}/respondents/${respondentId}`;
    try {
      const docRef = doc(db, 'sessions', currentSessionId, 'respondents', respondentId);
      await updateDoc(docRef, {
        plaqueAnalysis: plaqueAnalysis
      });
      setRespondents(prev => prev.map(r => r.id === respondentId ? { ...r, plaqueAnalysis } : r));
      await logActivity(currentUser, 'edit_data', `Melampirkan analisis plak AI untuk responden ID ${respondentId}`, 'berhasil');
    } catch (err) {
      console.error("Gagal melampirkan analisis plak:", err);
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleLoadMockData = async (mockData: RespondentData[]) => {
    setLoading(true);
    const path = `sessions/${currentSessionId}/respondents`;
    try {
      const colRef = collection(db, 'sessions', currentSessionId, 'respondents');
      const chunkSize = 40;
      for (let i = 0; i < mockData.length; i += chunkSize) {
        const chunk = mockData.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          const newDocRef = doc(colRef);
          const { id, ...payload } = item;
          batch.set(newDocRef, {
            ...payload,
            createdAt: new Date().toISOString(),
            createdBy: currentUser?.email || 'nazwazkia39@gmail.com'
          });
        });
        await batch.commit();
      }
      await logActivity(currentUser, 'impor_data', `Mengimpor ${mockData.length} sampel responden simulasi ke dalam sesi ${currentSessionName}`, 'berhasil');
    } catch (err) {
      console.error("Gagal mengunggah data kustom:", err);
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setLoading(false);
    }
  };

  const handleClearSessionData = async () => {
    setLoading(true);
    const path = `sessions/${currentSessionId}/respondents`;
    try {
      const colRef = collection(db, 'sessions', currentSessionId, 'respondents');
      const qSnapshot = await getDocs(colRef);
      
      const batch = writeBatch(db);
      qSnapshot.forEach((doc) => {
        batch.delete(doc.ref);
      });
      
      await batch.commit();
      await logActivity(currentUser, 'hapus_data', `Mengosongkan seluruh data responden dalam sesi ${currentSessionName}`, 'berhasil');
    } catch (err) {
      console.error("Gagal membersihkan data:", err);
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCloudBackup = async () => {
    const timestamp = new Date().toISOString();
    const backupId = `backup-${currentSessionId}-${Date.now()}`;
    const path = `backups/${backupId}`;
    try {
      const backupRef = doc(db, 'backups', backupId);
      
      // Clean up respondents list for safe backup storage
      const cleanRespondents = respondents.map(({ id, ...rest }) => rest);
      
      await setDoc(backupRef, {
        id: backupId,
        sessionId: currentSessionId,
        sessionName: currentSessionName,
        timestamp,
        backupBy: currentUser?.email || 'nazwazkia39@gmail.com',
        respondents: cleanRespondents
      });

      await logActivity(currentUser, 'backup', `Membuat cadangan data cloud sesi ${currentSessionName} (ID: ${backupId})`, 'berhasil');
      return backupId;
    } catch (err) {
      console.error("Gagal membuat backup cloud:", err);
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleRestoreData = async (restoredRespondents: any[]) => {
    setLoading(true);
    const path = `sessions/${currentSessionId}/respondents`;
    try {
      const batch = writeBatch(db);
      const colRef = collection(db, 'sessions', currentSessionId, 'respondents');
      
      restoredRespondents.forEach((item) => {
        const newDocRef = doc(colRef);
        const { id, ...payload } = item;
        batch.set(newDocRef, {
          ...payload,
          createdAt: payload.createdAt || new Date().toISOString(),
          createdBy: payload.createdBy || currentUser?.email || 'nazwazkia39@gmail.com'
        });
      });
      
      await batch.commit();
      await logActivity(currentUser, 'restore', `Memulihkan ${restoredRespondents.length} data responden dari cadangan cloud`, 'berhasil');
    } catch (err) {
      console.error("Gagal memulihkan data responden:", err);
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinSession = (id: string, name: string, passcode: string) => {
    setCurrentSessionId(id);
    setCurrentSessionName(name);
    setSessionPasscode(passcode);
    setActiveTab('dashboard');
  };

  const handleLogout = async () => {
    try {
      await logActivity(currentUser, 'logout', `Pengguna ${currentUser?.nama} berhasil keluar (Logout)`, 'berhasil');
      localStorage.removeItem('dentasync_bypassed_user');
      await signOut(auth);
      setCurrentUser(null);
    } catch (err) {
      console.error("Gagal melakukan logout:", err);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100" id="auth-loader">
        <div className="w-14 h-14 bg-teal-600/10 rounded-2xl flex items-center justify-center text-teal-600 dark:text-teal-400 border border-teal-500/20 shadow-md animate-pulse">
          <HeartPulse className="w-8 h-8 animate-bounce" />
        </div>
        <p className="text-slate-700 dark:text-slate-300 text-sm mt-5 font-bold uppercase tracking-widest">Inisialisasi DentaSync Enterprise...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <Login onLoginSuccess={(profile) => setCurrentUser(profile)} />;
  }

  // Check if Admin or Super Admin
  const hasAdminAccess = currentUser.role === 'super_admin' || currentUser.role === 'admin';

  // Filter the navigationConfig dynamically based on user permissions
  const filteredNavigationConfig = navigationConfig
    .map(menu => {
      // Terapis (and any non-admin) cannot see 'manajemen_pengguna'
      if (!hasAdminAccess && menu.id === 'manajemen_pengguna') {
        return null;
      }

      // Filter submenus inside data_sistem & pengaturan
      const filteredSubmenus = menu.submenus.filter(sub => {
        if (!hasAdminAccess) {
          // Hide backup & restore, and audit log from Terapis
          if (sub.id === 'backup_restore' || sub.id === 'audit_log') {
            return false;
          }
          // Hide system setting & identity edit from Terapis
          if (sub.id === 'pengaturan_sistem' || sub.id === 'identitas') {
            return false;
          }
        }
        return true;
      });

      // If a top-level menu has submenus, but all of them got filtered out, hide it
      if (menu.submenus.length > 0 && filteredSubmenus.length === 0) {
        return null;
      }

      return {
        ...menu,
        submenus: filteredSubmenus
      };
    })
    .filter((menu): menu is typeof navigationConfig[number] => menu !== null);

  // Navigation Items setup with Icons and text
  const navItems = [
    { id: 'dashboard', label: 'Dashboard Analitis', icon: TrendingUp, color: 'text-teal-600 dark:text-teal-400' },
    { id: 'input', label: 'Kuesioner Baru', icon: PlusCircle, color: 'text-teal-600 dark:text-teal-400' },
    { id: 'data', label: 'Data Responden', icon: TableProperties, color: 'text-teal-600 dark:text-teal-400' },
    { id: 'referrals', label: 'Sistem Rujukan', icon: FileSignature, color: 'text-teal-600 dark:text-teal-400' },
    { id: 'history', label: 'Riwayat Pemeriksaan', icon: History, color: 'text-teal-600 dark:text-teal-400' },
  ];

  if (hasAdminAccess) {
    navItems.push(
      { id: 'users', label: 'Kelola Surveyor', icon: ShieldCheck, color: 'text-amber-600 dark:text-amber-400' }
    );
  }

  const activeMenuObj = filteredNavigationConfig.find(m => m.id === activeMenu);
  const activeSubmenuObj = activeMenuObj?.submenus.find(s => s.id === activeSubmenu);
  const currentTabLabel = activeSubmenuObj 
    ? `${activeMenuObj?.label} • ${activeSubmenuObj.label}` 
    : (activeMenuObj?.label || 'DentaSync');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100 font-sans transition-colors duration-300" id="app-root">
      
      {/* 1. Left Collapsible Sidebar (Desktop Viewport Only) */}
      <aside 
        className={`hidden lg:flex flex-col border-r border-slate-200/80 bg-white/95 dark:bg-slate-900 dark:border-slate-800 h-screen sticky top-0 transition-all duration-300 z-30 shrink-0 ${sidebarCollapsed ? 'w-20' : 'w-72'}`}
        id="desktop-sidebar"
      >
        {/* Brand Area */}
        <div className={`p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between ${sidebarCollapsed ? 'justify-center' : ''}`}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md shadow-teal-500/20">
              <HeartPulse className="w-5.5 h-5.5" />
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col">
                <span className="text-md font-black text-slate-900 dark:text-white leading-none tracking-tight">DentaSync Pro</span>
                <span className="text-[9px] text-teal-600 dark:text-teal-400 font-extrabold tracking-widest mt-1 uppercase">Sistem Kesehatan Gigi</span>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Menus List */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto scrollbar-thin">
          {/* Primary Action Button */}
          <button
            onClick={() => {
              setActiveMenu('survei_pemeriksaan');
              setActiveSubmenu('input_survei');
              setMobileMenuOpen(false);
            }}
            className={`w-full mb-3.5 flex items-center justify-center gap-2 py-3 px-3.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-teal-600/20 hover:shadow-lg transition-all duration-200 cursor-pointer ${
              sidebarCollapsed ? 'px-2' : ''
            }`}
            title="Mulai Pemeriksaan Baru"
          >
            <Plus className="w-4.5 h-4.5 shrink-0 stroke-[3]" />
            {!sidebarCollapsed && <span className="truncate">Mulai Pemeriksaan Baru</span>}
          </button>

          {filteredNavigationConfig.map((menu) => {
            const hasSub = menu.submenus.length > 0;
            const isMenuExpanded = expandedMenus[menu.id];
            const isMenuActive = activeMenu === menu.id;

            return (
              <div key={menu.id} className="space-y-1">
                {/* Main Menu Button */}
                <button
                  onClick={() => handleMenuClick(menu.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isMenuActive 
                      ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/40 dark:text-teal-300 border border-teal-200/80 dark:border-teal-900/40 font-extrabold shadow-2xs' 
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  } ${sidebarCollapsed ? 'justify-center' : ''}`}
                  title={menu.label}
                >
                  <MaterialIcon 
                    name={menu.icon} 
                    className={`text-xl shrink-0 ${isMenuActive ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`} 
                  />
                  {!sidebarCollapsed && <span className="truncate">{menu.label}</span>}
                  
                  {!sidebarCollapsed && hasSub && (
                    <MaterialIcon 
                      name={isMenuExpanded ? 'expand_less' : 'expand_more'} 
                      className="ml-auto text-lg text-slate-400" 
                    />
                  )}
                  {!sidebarCollapsed && !hasSub && isMenuActive && (
                    <div className="w-1.5 h-1.5 bg-teal-600 dark:bg-teal-400 rounded-full ml-auto" />
                  )}
                </button>

                {/* Submenu Accordion Container */}
                {hasSub && isMenuExpanded && !sidebarCollapsed && (
                  <div className="pl-6 pr-2 py-1 space-y-1 border-l border-slate-200 dark:border-slate-800 ml-6 animate-fadeIn">
                    {menu.submenus.map((sub) => {
                      const isSubActive = activeMenu === menu.id && activeSubmenu === sub.id;
                      
                      // Check permission for surveyor & audit tools
                      const isRestricted = (sub.id === 'kelola_surveyor' || sub.id === 'role_pengguna' || sub.id === 'hak_akses' || sub.id === 'audit_log') && !hasAdminAccess;

                      return (
                        <button
                          key={sub.id}
                          onClick={() => handleSubmenuClick(menu.id, sub.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[11px] font-semibold transition-all duration-150 cursor-pointer text-left ${
                            isSubActive
                              ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/40 dark:text-teal-300 font-extrabold'
                              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <MaterialIcon 
                            name={sub.icon} 
                            className={`text-md ${isSubActive ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`} 
                          />
                          <span className="truncate flex-1">{sub.label}</span>
                          {isRestricted && (
                            <MaterialIcon name="lock" className="text-xs text-amber-500" title="Akses Terbatas" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* In-Sidebar User profile & collapse toggle */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 relative">
          {!sidebarCollapsed ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-teal-100 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-300 font-bold text-xs shrink-0 border border-teal-200 dark:border-teal-900/30">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate">{currentUser.nama}</span>
                  <span className="text-[9px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-widest mt-0.5">{currentUser.role.replace('_', ' ')}</span>
                </div>
              </div>
              <button
                onClick={handleToggleDarkMode}
                className="w-full flex items-center gap-2.5 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold cursor-pointer transition shadow-xs"
              >
                {darkMode ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Mode Terang</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Mode Gelap</span>
                  </>
                )}
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/30 dark:border-rose-900/30 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold transition duration-150 cursor-pointer shadow-xs"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout Sesi</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <button
                onClick={handleToggleDarkMode}
                className="p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer shadow-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
              >
                {darkMode ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-teal-600" />}
              </button>
              <button
                onClick={handleLogout}
                className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 hover:bg-rose-100 dark:bg-rose-950/30 dark:border-rose-900/30 cursor-pointer shadow-xs"
                title="Logout Sesi"
              >
                <LogOut className="w-4.5 h-4.5" />
              </button>
            </div>
          )}

          {/* Sidebar Expand/Collapse handle */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute bottom-4 -right-3 w-6.5 h-6.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-teal-600 dark:text-teal-400 rounded-full flex items-center justify-center cursor-pointer shadow-sm z-40 transition-all duration-200"
            title={sidebarCollapsed ? 'Buka Sidebar' : 'Kecilkan Sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> : <ChevronLeft className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />}
          </button>
        </div>
      </aside>

      {/* 2. Mobile Responsive Top Header Bar (Mobile/Tablet Only) */}
      <header className="lg:hidden bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between sticky top-0 z-40 shadow-xs backdrop-blur-md" id="mobile-header">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-teal-500/20">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-md font-black text-slate-900 dark:text-white leading-none tracking-tight">DentaSync Pro</h1>
            <p className="text-[9px] text-teal-600 dark:text-teal-400 font-extrabold uppercase tracking-widest mt-0.5">{currentTabLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme switcher */}
          <button
            onClick={handleToggleDarkMode}
            className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer transition-colors"
          >
            {darkMode ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-teal-600" />}
          </button>

          {/* Hamburger Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 rounded-lg cursor-pointer transition-colors"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* 3. Mobile Navigation Sheet Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex" id="mobile-drawer-overlay">
            {/* Backdrop click barrier */}
            <div 
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" 
              onClick={() => setMobileMenuOpen(false)}
            />
            {/* Nav Drawer Body */}
            <div className="relative flex flex-col w-4/5 max-w-xs h-full bg-white dark:bg-slate-900 p-6 shadow-2xl border-r border-slate-200 dark:border-slate-800 animate-fadeIn">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center text-white">
                    <HeartPulse className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white">DentaSync Pro</h2>
                    <p className="text-[9px] font-extrabold text-teal-600 dark:text-teal-400 tracking-widest uppercase">Sistem Kesehatan Gigi</p>
                  </div>
                </div>
                <button 
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              {/* Drawer Links */}
              <nav className="flex-1 space-y-2 overflow-y-auto pr-1">
                <button
                  onClick={() => {
                    setActiveMenu('survei_pemeriksaan');
                    setActiveSubmenu('input_survei');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full mb-3 flex items-center justify-center gap-2 py-3 px-3.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-teal-600/20 transition-all cursor-pointer"
                >
                  <Plus className="w-4.5 h-4.5 shrink-0 stroke-[3]" />
                  <span>Mulai Pemeriksaan Baru</span>
                </button>

                {filteredNavigationConfig.map((menu) => {
                  const hasSub = menu.submenus.length > 0;
                  const isMenuExpanded = expandedMenus[menu.id];
                  const isMenuActive = activeMenu === menu.id;

                  return (
                    <div key={menu.id} className="space-y-1">
                      <button
                        onClick={() => handleMenuClick(menu.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                          isMenuActive 
                            ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/40 dark:text-teal-300 border border-teal-200/80 dark:border-teal-900/30' 
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <MaterialIcon name={menu.icon} className="text-lg shrink-0" />
                        <span>{menu.label}</span>
                        {hasSub && (
                          <MaterialIcon name={isMenuExpanded ? 'expand_less' : 'expand_more'} className="ml-auto text-sm text-slate-400" />
                        )}
                      </button>

                      {hasSub && isMenuExpanded && (
                        <div className="pl-6 space-y-1 border-l border-slate-200 dark:border-slate-800 ml-4">
                          {menu.submenus.map((sub) => {
                            const isSubActive = activeMenu === menu.id && activeSubmenu === sub.id;
                            const isRestricted = (sub.id === 'kelola_surveyor' || sub.id === 'role_pengguna' || sub.id === 'hak_akses' || sub.id === 'audit_log') && !hasAdminAccess;

                            return (
                              <button
                                key={sub.id}
                                onClick={() => handleSubmenuClick(menu.id, sub.id)}
                                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold text-left ${
                                  isSubActive
                                    ? 'bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-300 font-extrabold'
                                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100/40'
                                }`}
                              >
                                <MaterialIcon name={sub.icon} className="text-md shrink-0 text-slate-400" />
                                <span className="truncate flex-1">{sub.label}</span>
                                {isRestricted && (
                                  <MaterialIcon name="lock" className="text-xs text-amber-500" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>

              {/* Profile Card & Logout in Drawer */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-teal-100 dark:bg-teal-950 flex items-center justify-center text-teal-700 dark:text-teal-300 font-bold text-xs shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{currentUser.nama}</span>
                    <span className="text-[9px] font-black text-teal-600 dark:text-teal-400 uppercase tracking-widest mt-0.5">{currentUser.role.replace('_', ' ')}</span>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900/30 dark:text-rose-300 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Right Side Main Content Viewport */}
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        
        {/* Top bar with breadcrumbs & active session status */}
        <div className="hidden lg:flex items-center justify-between px-8 py-4.5 bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800/80 shadow-xs backdrop-blur-md">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-bold animate-fadeIn" id="breadcrumbs">
            <span>DentaSync Pro</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            {(() => {
              const menuObj = filteredNavigationConfig.find(m => m.id === activeMenu);
              if (!menuObj) return <span className="text-teal-700 dark:text-teal-300 font-black uppercase tracking-wider text-[10px]">Dashboard</span>;
              
              const subObj = menuObj.submenus.find(s => s.id === activeSubmenu);
              
              return (
                <>
                  <span className={`${!subObj ? 'text-teal-700 dark:text-teal-300 font-black uppercase tracking-wider text-[10px]' : ''}`}>{menuObj.label}</span>
                  {subObj && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">/</span>
                      <span className="text-teal-700 dark:text-teal-300 font-black uppercase tracking-wider text-[10px]">
                        {subObj.label}
                      </span>
                    </>
                  )}
                </>
              );
            })()}
          </div>

          {/* Current Session Indicator */}
          <div className="flex items-center gap-2.5 px-4 py-2 bg-teal-50/80 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-900/30 rounded-xl max-w-[320px]">
            <Users className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate" title={currentSessionName}>
              Sesi Aktif: <strong className="font-bold text-teal-900 dark:text-teal-200">{currentSessionName}</strong>
            </span>
          </div>
        </div>

        {/* Dynamic Inner Main Scroll Viewport */}
        <div className="flex-1 p-5 sm:p-8 space-y-6">
          
          {/* Tab contents area */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs" id="loader-view">
              <div className="relative">
                <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin"></div>
                <HeartPulse className="w-5 h-5 text-teal-600 absolute inset-0 m-auto animate-pulse" />
              </div>
              <p className="text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-widest mt-5 animate-pulse">Menghubungkan ke Cloud Firestore...</p>
            </div>
          ) : (
            <div className="animate-fadeIn" id="tab-content-area">
              {/* 1. Dashboard View */}
              {(activeMenu === 'dashboard' || (activeMenu === 'survei_pemeriksaan' && activeSubmenu === 'dashboard')) && (
                <Dashboard 
                  respondents={respondents} 
                  onStartExamination={() => {
                    setActiveMenu('survei_pemeriksaan');
                    setActiveSubmenu('input_survei');
                  }}
                  onNavigate={(m, s) => {
                    setActiveMenu(m);
                    setActiveSubmenu(s);
                  }}
                />
              )}

              {/* 2. Form Examination Wizard View */}
              {activeMenu === 'survei_pemeriksaan' && activeSubmenu !== 'dashboard' && (
                <DentalForm 
                  onSaveRespondent={handleSaveRespondent} 
                  nextRespondentNumber={respondents.length + 1} 
                />
              )}

              {/* 2.5. AI Plak Detektor View */}
              {activeMenu === 'deteksi_plak' && (
                <AIPlakDetectorView 
                  respondents={respondents}
                  onAttachToPatient={handleAttachPlaqueAnalysis}
                  currentUser={currentUser}
                  currentSessionName={currentSessionName}
                  onNavigateToForm={() => {
                    setActiveMenu('survei_pemeriksaan');
                    setActiveSubmenu('input_survei');
                  }}
                />
              )}

              {/* 3. Data Pasien & Riwayat */}
              {(activeMenu === 'data_pasien' || activeMenu === 'data_responden' || activeMenu === 'rujukan_pasien') && (
                <div className="space-y-6">
                  {/* Internal Sub-menu Header Tabs */}
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3 overflow-x-auto scrollbar-none">
                    <button
                      onClick={() => setActiveSubmenu('daftar_responden')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'daftar_responden' || activeSubmenu === ''
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <Users className="w-4 h-4" /> Daftar Pasien
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('tambah_responden')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'tambah_responden'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <UserPlus className="w-4 h-4" /> Tambah Pasien Baru
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('riwayat_pemeriksaan')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'riwayat_pemeriksaan'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <History className="w-4 h-4" /> Riwayat Rekam Medis
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('daftar_rujukan')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'daftar_rujukan' || activeSubmenu === 'rujukan_baru'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <FileText className="w-4 h-4" /> Surat &amp; Data Rujukan
                    </button>
                  </div>

                  {/* Submenu Views */}
                  {(activeSubmenu === 'daftar_responden' || activeSubmenu === '') && (
                    <RespondentsList 
                      respondents={respondents} 
                      onDeleteRespondent={handleDeleteRespondent} 
                    />
                  )}
                  {activeSubmenu === 'tambah_responden' && (
                    <TambahRespondenQuick 
                      onAddIdentity={(newPatient) => {
                        localStorage.setItem('dentasync_autofill_patient_name', newPatient.nama);
                        setActiveMenu('survei_pemeriksaan');
                        setActiveSubmenu('input_survei');
                      }} 
                    />
                  )}
                  {activeSubmenu === 'riwayat_pemeriksaan' && (
                    <RespondentHistory 
                      respondents={respondents} 
                      onSelectRespondentForForm={(nama) => {
                        localStorage.setItem('dentasync_autofill_patient_name', nama);
                        setActiveMenu('survei_pemeriksaan');
                        setActiveSubmenu('input_survei');
                      }}
                    />
                  )}
                  {(activeSubmenu === 'daftar_rujukan' || activeSubmenu === 'rujukan_baru') && (
                    <ReferralSystem currentUser={currentUser} initialShowForm={activeSubmenu === 'rujukan_baru'} />
                  )}
                </div>
              )}

              {/* 4. Laporan & Ekspor */}
              {activeMenu === 'laporan_analitik' && (
                <div className="space-y-6">
                  {/* Internal Sub-menu Header Tabs */}
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3 overflow-x-auto scrollbar-none">
                    <button
                      onClick={() => setActiveSubmenu('analisis_deskriptif')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'analisis_deskriptif' || activeSubmenu === ''
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <TrendingUp className="w-4 h-4" /> Ringkasan &amp; Grafik
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('analisis_bivariat')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'analisis_bivariat'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <GitCompare className="w-4 h-4" /> Analisis Bivariat
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('uji_normalitas')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'uji_normalitas'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <Activity className="w-4 h-4" /> Uji Normalitas
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('laporan')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'laporan'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <FileSpreadsheet className="w-4 h-4" /> Laporan Detail
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('ekspor_data')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'ekspor_data'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <Download className="w-4 h-4" /> Unduh &amp; Ekspor Data
                    </button>
                  </div>

                  {/* Submenu Views */}
                  {(activeSubmenu === 'analisis_deskriptif' || activeSubmenu === '') && (
                    <StatistikView
                      respondents={respondents}
                      currentUser={currentUser}
                      currentSessionName={currentSessionName}
                    />
                  )}
                  {activeSubmenu === 'analisis_bivariat' && (
                    <BivariateAnalysisView
                      respondents={respondents}
                      currentUser={currentUser}
                      currentSessionName={currentSessionName}
                    />
                  )}
                  {activeSubmenu === 'uji_normalitas' && (
                    <NormalityTestView
                      respondents={respondents}
                      currentUser={currentUser}
                      currentSessionName={currentSessionName}
                    />
                  )}
                  {activeSubmenu === 'laporan' && (
                    <LaporanDetail respondents={respondents} />
                  )}
                  {activeSubmenu === 'ekspor_data' && (
                    <EksporDataHub respondents={respondents} currentSessionName={currentSessionName} />
                  )}
                </div>
              )}

              {/* 5. Pengaturan & Petugas */}
              {(activeMenu === 'pengaturan_layanan' || activeMenu === 'manajemen_pengguna' || activeMenu === 'data_sistem' || activeMenu === 'pengaturan') && (
                <div className="space-y-6">
                  {/* Internal Sub-menu Header Tabs */}
                  <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3 overflow-x-auto scrollbar-none">
                    {hasAdminAccess && (
                      <button
                        onClick={() => setActiveSubmenu('kelola_surveyor')}
                        className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                          activeSubmenu === 'kelola_surveyor' || (hasAdminAccess && activeSubmenu === '')
                            ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                        }`}
                      >
                        <UserCheck className="w-4 h-4" /> Daftar Petugas
                      </button>
                    )}
                    <button
                      onClick={() => setActiveSubmenu('pengaturan_sistem')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'pengaturan_sistem' || (!hasAdminAccess && activeSubmenu === '')
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <Settings className="w-4 h-4" /> Pengaturan Sistem
                    </button>
                    <button
                      onClick={() => setActiveSubmenu('panduan')}
                      className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-2 shrink-0 ${
                        activeSubmenu === 'panduan'
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-teal-50/50'
                      }`}
                    >
                      <HelpCircle className="w-4 h-4" /> Panduan &amp; FAQ
                    </button>
                  </div>

                  {/* Submenu Views */}
                  {(activeSubmenu === 'kelola_surveyor' || (hasAdminAccess && activeSubmenu === '')) && (
                    hasAdminAccess ? <UserManagement currentUser={currentUser} /> : <AksesTerbatasView />
                  )}
                  {(activeSubmenu === 'pengaturan_sistem' || (!hasAdminAccess && activeSubmenu === '')) && (
                    <PengaturanSistemView onNavigate={handleSubmenuClick} />
                  )}
                  {activeSubmenu === 'panduan' && (
                    <PanduanPenggunaanView />
                  )}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Global footer */}
        <footer className="mt-auto px-8 py-3.5 border-t border-slate-200 dark:border-slate-800/80 bg-white/50 dark:bg-slate-900/50 text-center flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium" id="app-footer">
          <div className="flex items-center gap-1.5">
            <HeartPulse className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span className="font-extrabold text-slate-700 dark:text-slate-300">DentaSync Pro</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
            Sistem Kesehatan Gigi &amp; Mulut
          </div>
        </footer>

      </main>

    </div>
  );
}
