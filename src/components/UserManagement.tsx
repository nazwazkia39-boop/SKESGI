import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserProfile } from '../types';
import { 
  createUserByAdmin, 
  updateUserByAdmin, 
  toggleUserStatus, 
  deleteUserPermanently 
} from '../lib/authService';
import { logActivity } from '../lib/auditService';
import { 
  Users, 
  UserPlus, 
  Search, 
  Filter, 
  ShieldCheck, 
  Trash2, 
  Edit3, 
  ToggleLeft, 
  ToggleRight,
  Sparkles,
  Phone,
  Building2,
  Lock,
  Mail,
  User as UserIcon,
  Loader2,
  Calendar,
  AlertTriangle,
  FileCheck,
  Check,
  ArrowUpDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UserManagementProps {
  currentUser: UserProfile;
}

export default function UserManagement({ currentUser }: UserManagementProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [instansiFilter, setInstansiFilter] = useState('');
  const [sortBy, setSortBy] = useState<'nama' | 'createdAt' | 'lastLoginAt'>('nama');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);
  
  // Form State
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [telepon, setTelepon] = useState('');
  const [instansi, setInstansi] = useState('');
  const [role, setRole] = useState<'super_admin' | 'admin' | 'terapis' | 'peneliti'>('terapis');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'aktif' | 'nonaktif'>('aktif');
  
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Delete Dialog State
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deleteType, setDeleteType] = useState<'soft' | 'hard'>('soft');
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Load user data in real-time
  useEffect(() => {
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const usersData: UserProfile[] = [];
      snapshot.forEach((doc) => {
        usersData.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      setUsers(usersData);
      setLoading(false);
    }, (error) => {
      console.error("Gagal memuat daftar pengguna:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Form handling
  const resetForm = () => {
    setNama('');
    setUsername('');
    setEmail('');
    setTelepon('');
    setInstansi('');
    setRole('terapis');
    setPassword('');
    setStatus('aktif');
    setFormError('');
    setFormSuccess('');
    setEditTarget(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setPassword(Math.random().toString(36).slice(-8) + 'A@1'); // random safe temp password
    setShowModal(true);
  };

  const handleOpenEdit = (user: UserProfile) => {
    // Auth Check
    if (currentUser.role === 'admin' && user.role === 'super_admin') {
      alert('Akses Ditolak: Admin tidak diizinkan mengubah akun Super Admin.');
      return;
    }
    
    resetForm();
    setEditTarget(user);
    setNama(user.nama);
    setUsername(user.username);
    setEmail(user.email);
    setTelepon(user.telepon || '');
    setInstansi(user.instansi || '');
    setRole(user.role);
    setStatus(user.status);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!nama.trim() || !username.trim() || !email.trim()) {
      setFormError('Harap lengkapi semua kolom wajib (Nama, Username, Email).');
      return;
    }

    setFormLoading(true);

    try {
      if (editTarget) {
        // Edit flow
        const updatedFields: Partial<UserProfile> = {
          nama: nama.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim(),
          telepon: telepon.trim(),
          instansi: instansi.trim(),
          role,
          status
        };

        await updateUserByAdmin(currentUser, editTarget.uid, updatedFields);
        setFormSuccess('Data pengguna berhasil diperbarui!');
        setTimeout(() => {
          setShowModal(false);
          resetForm();
        }, 1200);
      } else {
        // Add flow
        if (!password.trim()) {
          setFormError('Password sementara wajib diisi.');
          setFormLoading(false);
          return;
        }

        const newUserPayload: Omit<UserProfile, 'uid' | 'createdAt'> = {
          nama: nama.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          telepon: telepon.trim(),
          instansi: instansi.trim(),
          role,
          status
        };

        await createUserByAdmin(currentUser, newUserPayload, password);
        setFormSuccess('Pengguna baru berhasil ditambahkan! Email verifikasi telah dikirim.');
        setTimeout(() => {
          setShowModal(false);
          resetForm();
        }, 1500);
      }
    } catch (err: any) {
      setFormError(err.message || 'Terjadi kesalahan saat memproses data.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);

    try {
      if (deleteType === 'soft') {
        await toggleUserStatus(currentUser, deleteTarget.uid, 'aktif'); // sets to 'nonaktif'
        setDeleteTarget(null);
      } else {
        await deleteUserPermanently(currentUser, deleteTarget.uid, deleteTarget.email);
        setDeleteTarget(null);
      }
    } catch (err: any) {
      alert('Gagal menghapus pengguna: ' + err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const toggleSort = (field: 'nama' | 'createdAt' | 'lastLoginAt') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Stats calculation
  const totalCount = users.length;
  const superAdminCount = users.filter(u => u.role === 'super_admin').length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const terapisCount = users.filter(u => u.role === 'terapis').length;
  const penelitiCount = users.filter(u => u.role === 'peneliti').length;
  const activeCount = users.filter(u => u.status === 'aktif').length;
  const inactiveCount = users.filter(u => u.status === 'nonaktif').length;

  // Search & Filter computation
  const filteredUsers = users
    .filter((u) => {
      const matchSearch = 
        u.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.instansi || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchRole = roleFilter ? u.role === roleFilter : true;
      const matchStatus = statusFilter ? u.status === statusFilter : true;
      const matchInstansi = instansiFilter ? (u.instansi || '') === instansiFilter : true;

      return matchSearch && matchRole && matchStatus && matchInstansi;
    })
    .sort((a, b) => {
      let valA = a[sortBy] || '';
      let valB = b[sortBy] || '';
      if (sortBy === 'nama') {
        return sortOrder === 'asc' 
          ? valA.localeCompare(valB) 
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc'
          ? new Date(valA).getTime() - new Date(valB).getTime()
          : new Date(valB).getTime() - new Date(valA).getTime();
      }
    });

  // Extract all distinct Instansi for filter
  const distinctInstansi = Array.from(new Set(users.map(u => u.instansi).filter(Boolean)));

  const getRoleBadge = (roleStr: string) => {
    switch (roleStr) {
      case 'super_admin':
        return <span className="px-2 py-1 text-[9px] font-extrabold bg-rose-50 text-rose-700 border border-rose-100 rounded-md uppercase tracking-wider">Super Admin</span>;
      case 'admin':
        return <span className="px-2 py-1 text-[9px] font-extrabold bg-rose-50 text-rose-700 border border-rose-100 rounded-md uppercase tracking-wider">Admin</span>;
      case 'terapis':
        return <span className="px-2 py-1 text-[9px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-md uppercase tracking-wider">Terapis Gigi &amp; Mulut</span>;
      case 'peneliti':
        return <span className="px-2 py-1 text-[9px] font-extrabold bg-amber-50 text-amber-700 border border-amber-100 rounded-md uppercase tracking-wider font-bold">Peneliti</span>;
      default:
        return <span className="px-2 py-1 text-[9px] font-semibold bg-slate-100 text-slate-700 rounded-md uppercase tracking-wider">{roleStr}</span>;
    }
  };

  const getInitials = (name: string) => {
    return name ? name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : 'US';
  };

  const isActionDisabled = (user: UserProfile) => {
    if (currentUser.role === 'admin' && user.role === 'super_admin') return true;
    if (user.uid === currentUser.uid) return true; // prevent editing / deleting self here
    return false;
  };

  return (
    <div className="space-y-6" id="user-management-panel">
      {/* Dynamic Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-4 animate-fadeIn" id="user-stats-grid">
        <div className="premium-card p-4 shadow-xs border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest block">Total Akun</span>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono">{totalCount}</span>
            <span className="text-[10px] font-bold text-slate-400">user</span>
          </div>
        </div>
        
        <div className="premium-card p-4 shadow-xs border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold text-rose-500 uppercase tracking-widest block">Super Admin</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono mt-2 block">{superAdminCount}</span>
        </div>

        <div className="premium-card p-4 shadow-xs border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold text-rose-600 dark:text-pink-400 uppercase tracking-widest block">Admin</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono mt-2 block">{adminCount}</span>
        </div>

        <div className="premium-card p-4 shadow-xs border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block">Terapis Gigi</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono mt-2 block">{terapisCount}</span>
        </div>

        <div className="premium-card p-4 shadow-xs border border-slate-200 dark:border-slate-800">
          <span className="text-[10px] font-bold text-amber-550 dark:text-amber-400 uppercase tracking-widest block">Peneliti</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white font-mono mt-2 block">{penelitiCount}</span>
        </div>

        <div className="premium-card p-4 shadow-xs bg-emerald-50/10 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/40">
          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block">Aktif</span>
          <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 font-mono mt-2 block">{activeCount}</span>
        </div>

        <div className="premium-card p-4 shadow-xs bg-rose-50/10 dark:bg-rose-950/10 border-rose-100 dark:border-rose-900/40">
          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-450 uppercase tracking-widest block">Nonaktif</span>
          <span className="text-xl font-extrabold text-rose-700 dark:text-rose-300 font-mono mt-2 block">{inactiveCount}</span>
        </div>
      </div>

      {/* Control Area */}
      <div className="premium-card p-6 border border-slate-200 dark:border-slate-800" id="user-controls">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/30 rounded-xl flex items-center justify-center text-rose-600 dark:text-pink-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider font-display">Kelola Akun Petugas & Terapis</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Daftar akun petugas kesehatan, terapis gigi, dan kelola hak akses sistem.</p>
            </div>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-2 px-4.5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4 text-rose-200" />
            <span>Tambah Akun Baru</span>
          </button>
        </div>

        {/* Filters and Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-rose-600/60" />
            </span>
            <input
              type="text"
              placeholder="Cari nama, email, instansi..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-850 dark:text-slate-100 focus:outline-none focus:ring-4 focus:ring-rose-600/10 focus:border-rose-600 transition font-semibold"
            />
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Filter className="w-4 h-4 text-rose-600/60" />
            </span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-rose-600/10 focus:border-rose-600 transition cursor-pointer font-bold"
            >
              <option value="">Semua Role</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="terapis">Terapis Gigi</option>
              <option value="peneliti">Peneliti</option>
            </select>
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <FileCheck className="w-4 h-4 text-rose-600/60" />
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-rose-600/10 focus:border-rose-600 transition cursor-pointer font-bold"
            >
              <option value="">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>

          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Building2 className="w-4 h-4 text-rose-600/60" />
            </span>
            <select
              value={instansiFilter}
              onChange={(e) => setInstansiFilter(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-rose-600/10 focus:border-rose-600 transition cursor-pointer font-bold"
            >
              <option value="">Semua Instansi</option>
              {distinctInstansi.map((inst, idx) => (
                <option key={idx} value={inst}>{inst}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => toggleSort('nama')}
              className={`flex-1 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${sortBy === 'nama' ? 'text-rose-600 border-rose-200 bg-rose-50/10' : 'text-slate-600 dark:text-slate-300'}`}
              title="Urutkan Nama"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Nama</span>
            </button>
            <button
              onClick={() => toggleSort('createdAt')}
              className={`flex-1 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${sortBy === 'createdAt' ? 'text-rose-600 border-rose-200 bg-rose-50/10' : 'text-slate-600 dark:text-slate-300'}`}
              title="Urutkan Tanggal"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Tanggal</span>
            </button>
          </div>
        </div>

        {/* User Table */}
        <div className="mt-6 overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl" id="user-table-wrapper">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-rose-600 animate-spin" />
              <p className="text-xs text-slate-400 font-bold mt-2">Memuat basis data pengguna...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-slate-450 font-bold">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              <p className="text-xs">Tidak ada pengguna yang cocok dengan filter pencarian.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-800/60 border-b border-slate-150 dark:border-slate-800 text-[10px] font-bold uppercase text-slate-550 tracking-wider">
                  <th className="py-4 px-4">Pengguna</th>
                  <th className="py-4 px-4">Role / Instansi</th>
                  <th className="py-4 px-4">Hubungi</th>
                  <th className="py-4 px-4">Sesi Masuk</th>
                  <th className="py-4 px-4 text-center">Status</th>
                  <th className="py-4 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-300">
                {filteredUsers.map((user) => (
                  <tr key={user.uid} className="hover:bg-rose-50/10 dark:hover:bg-slate-800/20 transition-colors">
                    <td className="py-3.5 px-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950 border border-rose-100 dark:border-rose-900/60 flex items-center justify-center text-rose-700 dark:text-pink-400 font-bold text-xs shrink-0 shadow-3xs">
                        {getInitials(user.nama)}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-slate-850 dark:text-white block truncate">{user.nama}</span>
                        <span className="text-[10px] text-slate-400 font-bold truncate">@{user.username}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-1">
                        <div>{getRoleBadge(user.role)}</div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">{user.instansi || 'Umum'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {user.email}</span>
                        {user.telepon && (
                          <span className="flex items-center gap-1.5 mt-1"><Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" /> {user.telepon}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[10px] text-slate-450 font-bold">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3.5 h-3.5 shrink-0" /> Terdaftar: {user.createdAt ? new Date(user.createdAt).toLocaleDateString('id-ID') : '-'}
                        </span>
                        {user.lastLoginAt && (
                          <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-emerald-550 rounded-full animate-pulse" /> Sesi: {new Date(user.lastLoginAt).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2.5 py-1 text-[9px] font-black rounded-full uppercase tracking-wider ${user.status === 'aktif' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'}`}>
                        {user.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          disabled={isActionDisabled(user)}
                          onClick={() => handleOpenEdit(user)}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer transition"
                          title="Ubah Data"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        
                        <button
                          disabled={isActionDisabled(user)}
                          onClick={async () => {
                            try {
                              await toggleUserStatus(currentUser, user.uid, user.status);
                            } catch (e: any) {
                              alert('Gagal mengubah status: ' + e.message);
                            }
                          }}
                          className="p-1.5 hover:bg-slate-150 dark:hover:bg-slate-800 rounded-xl text-slate-500 hover:text-blue-600 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer transition"
                          title={user.status === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                        >
                          {user.status === 'aktif' ? <ToggleRight className="w-5 h-5 text-blue-600" /> : <ToggleLeft className="w-5 h-5 text-slate-400" />}
                        </button>

                        <button
                          disabled={isActionDisabled(user)}
                          onClick={() => {
                            setDeleteTarget(user);
                            setDeleteType('soft');
                          }}
                          className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-400 hover:text-rose-600 disabled:opacity-40 disabled:hover:bg-transparent cursor-pointer transition"
                          title="Hapus Akun"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add / Edit Dialog */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-display mb-1">
                {editTarget ? 'Edit Profil Pengguna' : 'Tambah Pengguna Baru'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mb-5 font-semibold">
                {editTarget ? 'Ubah informasi profil surveyor lapangan.' : 'Kirim verifikasi pendaftaran instan secara otomatis.'}
              </p>

              {formError && (
                <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-100 rounded-xl text-rose-700 text-xs font-bold mb-4">
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 rounded-xl text-emerald-700 text-xs font-bold mb-4">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Nama Lengkap *</label>
                    <input
                      type="text"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="drg. Sarah Amanda"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-semibold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Username *</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="sarahamanda"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-semibold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Email *</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="sarah@dentasync.com"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-semibold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600"
                      required
                      disabled={!!editTarget}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Nomor HP</label>
                    <input
                      type="text"
                      value={telepon}
                      onChange={(e) => setTelepon(e.target.value)}
                      placeholder="08123456789"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-semibold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Instansi</label>
                    <input
                      type="text"
                      value={instansi}
                      onChange={(e) => setInstansi(e.target.value)}
                      placeholder="Puskesmas Sukamaju"
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-semibold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Hak Akses / Role *</label>
                    <select
                      value={role}
                      onChange={(e: any) => setRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-bold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 cursor-pointer"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="terapis">Terapis Gigi dan Mulut</option>
                      <option value="peneliti">Peneliti</option>
                    </select>
                  </div>
                </div>

                {!editTarget && (
                  <div className="bg-blue-50/50 dark:bg-blue-950/20 p-4 border border-blue-100 dark:border-blue-900/60 rounded-2xl">
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-blue-700 dark:text-blue-400 mb-1">Sandi Sementara Keamanan *</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Sandi Sementara"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 font-bold"
                        required
                      />
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
                    </div>
                    <p className="text-[10px] text-blue-650 dark:text-blue-400 leading-relaxed font-semibold mt-2">
                      * Link verifikasi pendaftaran instan akan terkirim secara otomatis kepada email yang didaftarkan.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1">Status Keaktifan</label>
                    <select
                      value={status}
                      onChange={(e: any) => setStatus(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl font-bold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 cursor-pointer"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif (Batasi Akun)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-xs"
                  >
                    {formLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-blue-200" />
                        <span>{editTarget ? 'Simpan Perubahan' : 'Daftarkan Pengguna'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Dialog (Soft Delete / Hard Delete selector) */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl relative"
            >
              <div className="flex items-start gap-3.5 mb-4 text-left">
                <div className="w-10 h-10 bg-rose-50 dark:bg-rose-950/40 rounded-xl flex items-center justify-center text-rose-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">Hapus Akun Pengguna</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Konfirmasi penghapusan untuk pengguna <strong className="text-slate-700 dark:text-slate-300">{deleteTarget.nama}</strong>.</p>
                </div>
              </div>

              <div className="space-y-3 my-4">
                <button
                  type="button"
                  onClick={() => setDeleteType('soft')}
                  className={`w-full p-4 border rounded-2xl flex items-start gap-3 text-left transition cursor-pointer ${deleteType === 'soft' ? 'border-rose-600 bg-rose-50/10' : 'border-slate-200/60 hover:bg-slate-50'}`}
                >
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${deleteType === 'soft' ? 'border-rose-600 text-rose-600' : 'border-slate-300'}`}>
                    {deleteType === 'soft' && <div className="w-2.5 h-2.5 rounded-full bg-rose-600" />}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-white block">Soft Delete (Dinonaktifkan)</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Pengguna tidak akan dapat mengakses aplikasi, namun seluruh riwayat data input mereka tetap aman tersimpan di basis data.</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteType('hard')}
                  className={`w-full p-4 border rounded-2xl flex items-start gap-3 text-left transition cursor-pointer ${deleteType === 'hard' ? 'border-rose-600 bg-rose-50/10' : 'border-slate-200/60 hover:bg-slate-50'}`}
                >
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${deleteType === 'hard' ? 'border-rose-600 text-rose-600' : 'border-slate-300'}`}>
                    {deleteType === 'hard' && <div className="w-2.5 h-2.5 rounded-full bg-rose-600" />}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-rose-750 dark:text-rose-400 block">Hard Delete (Hapus Permanen)</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Menghapus data profil akun pengguna secara permanen dari Cloud Firestore (Pemberitahuan: tidak dapat dibatalkan).</span>
                  </div>
                </button>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition cursor-pointer text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSubmit}
                  disabled={deleteLoading}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition cursor-pointer text-xs flex items-center gap-1.5"
                >
                  {deleteLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>Konfirmasi Hapus</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
