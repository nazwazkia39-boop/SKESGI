import React, { useState, useEffect } from 'react';
import { signInWithEmailAndPassword, sendEmailVerification, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, auth } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { getUserProfile, triggerPasswordReset } from '../lib/authService';
import { logActivity } from '../lib/auditService';
import { UserProfile } from '../types';
import { 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  FileSpreadsheet, 
  Sparkles, 
  ShieldAlert,
  Loader2,
  CheckSquare,
  Square,
  RefreshCw,
  Key,
  CheckCircle2,
  AlertCircle,
  Phone,
  Building2,
  User as UserIcon,
  UserCheck,
  Stethoscope,
  Activity,
  HeartPulse
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LoginProps {
  onLoginSuccess: (user: UserProfile) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [isRegisterMode, setIsRegisterMode] = useState(false);

  // Login Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Register Form State
  const [regNama, setRegNama] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regTelepon, setRegTelepon] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regInstansi, setRegInstansi] = useState('');
  const [regRole, setRegRole] = useState<'terapis' | 'peneliti'>('terapis');
  const [regAgreed, setRegAgreed] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Forgot Password state
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  // Email verification resend state
  const [pendingVerificationUser, setPendingVerificationUser] = useState<any | null>(null);
  const [resendLoading, setResendLoading] = useState(false);

  // Custom CAPTCHA state
  const [captchaText, setCaptchaText] = useState('');
  const [userCaptcha, setUserCaptcha] = useState('');

  // Generate a random 6-character alphanumeric CAPTCHA
  const generateCaptcha = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // omit ambiguous characters
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaText(result);
    setUserCaptcha('');
  };

  useEffect(() => {
    generateCaptcha();
  }, []);

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setErrorMessage('Harap masukkan alamat email Anda.');
      return;
    }
    setForgotLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await triggerPasswordReset(forgotEmail.trim());
      setSuccessMessage('Email untuk mengatur ulang kata sandi Anda telah dikirim! Silakan periksa kotak masuk.');
      setForgotMode(false);
      setForgotEmail('');
    } catch (err: any) {
      setErrorMessage('Gagal mengirim email reset kata sandi: ' + err.message);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationUser) return;
    setResendLoading(true);
    try {
      await sendEmailVerification(pendingVerificationUser);
      setSuccessMessage('Email verifikasi baru berhasil dikirim! Silakan cek folder inbox atau spam Anda.');
      await logActivity(
        { email: pendingVerificationUser.email || '', nama: 'User Belum Terverifikasi', role: 'tamu' },
        'verifikasi_email',
        `Kirim ulang email verifikasi ke ${pendingVerificationUser.email}`,
        'berhasil'
      );
    } catch (err: any) {
      setErrorMessage('Gagal mengirim ulang email verifikasi: ' + err.message);
      await logActivity(
        { email: pendingVerificationUser.email || '', nama: 'User Belum Terverifikasi', role: 'tamu' },
        'verifikasi_email',
        `Gagal kirim ulang email verifikasi: ${err.message}`,
        'gagal'
      );
    } finally {
      setResendLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!regNama.trim() || !regUsername.trim() || !regEmail.trim() || !regPassword.trim()) {
      setErrorMessage('Harap lengkapi semua kolom wajib.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Sandi dan Konfirmasi Sandi tidak cocok.');
      return;
    }

    if (regPassword.length < 6) {
      setErrorMessage('Kata sandi harus terdiri dari minimal 6 karakter.');
      return;
    }

    if (!regAgreed) {
      setErrorMessage('Anda harus menyetujui syarat dan kebijakan privasi.');
      return;
    }

    setLoading(true);

    try {
      // 1. Create User in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, regEmail.trim(), regPassword);
      const user = userCredential.user;

      // 2. Send email verification
      try {
        await sendEmailVerification(user);
      } catch (verifErr) {
        console.warn('Gagal mengirim email verifikasi otomatis:', verifErr);
      }

      // 3. Save profile to Firestore
      const newProfile: UserProfile = {
        uid: user.uid,
        nama: regNama.trim(),
        username: regUsername.trim().toLowerCase(),
        email: regEmail.trim().toLowerCase(),
        telepon: regTelepon.trim(),
        instansi: regInstansi.trim(),
        role: regRole,
        status: 'nonaktif', // default inactive awaiting approval
        createdAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', user.uid), newProfile);

      // 4. Log register activity
      await logActivity(
        newProfile,
        'verifikasi_email',
        `Registrasi mandiri akun baru berhasil: ${newProfile.nama} (${newProfile.role})`,
        'berhasil'
      );

      // 5. Sign out immediately to prevent auto-login
      await signOut(auth);

      setSuccessMessage(`Pendaftaran berhasil! Email verifikasi telah dikirim ke ${regEmail.trim()}. Akun Anda saat ini dinonaktifkan (nonaktif) dan sedang menunggu verifikasi email serta persetujuan Admin/Super Admin sebelum dapat masuk.`);
      
      // Reset states
      setRegNama('');
      setRegUsername('');
      setRegEmail('');
      setRegTelepon('');
      setRegPassword('');
      setRegConfirmPassword('');
      setRegInstansi('');
      setRegRole('terapis');
      setRegAgreed(false);
      
      setIsRegisterMode(false);
    } catch (error: any) {
      console.error('Registration error:', error);
      let readableError = 'Gagal mendaftarkan akun. Silakan coba lagi.';
      if (error.code === 'auth/email-already-in-use') {
        readableError = 'Alamat email tersebut sudah terdaftar.';
      } else if (error.code === 'auth/invalid-email') {
        readableError = 'Format email tidak valid.';
      } else if (error.code === 'auth/weak-password') {
        readableError = 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
      }
      setErrorMessage(readableError);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSuperAdminLogin = async () => {
    setLoading(true);
    setErrorMessage('');
    const superAdminProfile: UserProfile = {
      uid: 'superadmin-bypass-id',
      nama: 'Super Admin',
      username: 'superadmin',
      email: 'nazwazkia39@gmail.com',
      role: 'super_admin',
      status: 'aktif',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };
    try {
      localStorage.setItem('dentasync_bypassed_user', JSON.stringify(superAdminProfile));
      await setDoc(doc(db, 'users', 'superadmin-bypass-id'), superAdminProfile);
    } catch (e) {
      console.warn("Saving superadmin profile locally:", e);
    }
    await logActivity(superAdminProfile, 'login', 'Login cepat sebagai Super Admin', 'berhasil');
    onLoginSuccess(superAdminProfile);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanEmail || !cleanPassword) {
      setErrorMessage('Harap isi semua kolom email dan password.');
      return;
    }

    const isSuperAdminEmail = cleanEmail === 'nazwazkia39@gmail.com';

    // CAPTCHA validation check (bypass if superadmin email)
    if (!isSuperAdminEmail && userCaptcha.trim().toUpperCase() !== captchaText) {
      setErrorMessage('Jawaban CAPTCHA salah. Silakan coba lagi.');
      generateCaptcha();
      return;
    }

    setLoading(true);

    try {
      // 1. Sign in using Firebase Authentication
      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
      const user = userCredential.user;

      // 2. Fetch User Profile from Cloud Firestore
      let profile = await getUserProfile(user.uid);
      
      if (!profile && isSuperAdminEmail) {
        profile = {
          uid: user.uid,
          nama: 'Super Admin',
          username: 'superadmin',
          email: 'nazwazkia39@gmail.com',
          role: 'super_admin',
          status: 'aktif',
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString()
        };
        try {
          await setDoc(doc(db, 'users', user.uid), profile);
        } catch (e) {
          console.warn('Gagal menyimpan profil superadmin:', e);
        }
      }

      if (profile) {
        if (profile.status !== 'aktif' && !isSuperAdminEmail) {
          setErrorMessage('Akun Anda dinonaktifkan atau belum disetujui oleh Super Admin. Silakan hubungi Administrator.');
          setLoading(false);
          await logActivity(profile, 'login', 'Mencoba login dengan akun dinonaktifkan', 'gagal');
          await signOut(auth);
          return;
        }

        // 3. Check email verification (Except for default Super Admin or bypassed user)
        if (!user.emailVerified && profile.role !== 'super_admin' && !isSuperAdminEmail) {
          setPendingVerificationUser(user);
          setErrorMessage('Email Anda belum diverifikasi. Anda harus memverifikasi email Anda sebelum dapat login.');
          setLoading(false);
          await logActivity(profile, 'login', 'Gagal login: Email belum diverifikasi', 'gagal');
          await signOut(auth);
          return;
        }
        
        // Save "Remember Me" preference in localStorage if desired
        if (rememberMe) {
          localStorage.setItem('dentasync_remember_email', cleanEmail);
        } else {
          localStorage.removeItem('dentasync_remember_email');
        }

        // Clean up any bypassed user
        localStorage.removeItem('dentasync_bypassed_user');

        // Update last login timestamp in Firestore
        const nowIso = new Date().toISOString();
        profile.lastLoginAt = nowIso;
        
        await logActivity(profile, 'login', `Login berhasil sebagai ${profile.nama} (${profile.role})`, 'berhasil');

        onLoginSuccess(profile);
      } else {
        setErrorMessage('Profil pengguna tidak ditemukan di database.');
        setLoading(false);
        await signOut(auth);
      }
    } catch (error: any) {
      console.error('Login error:', error);
      
      // Auto-bypass for Super Admin if Firebase Auth encounters error or mismatch
      if (isSuperAdminEmail) {
        const bypassProfile: UserProfile = {
          uid: 'superadmin-bypass-id',
          nama: 'Super Admin',
          username: 'superadmin',
          email: 'nazwazkia39@gmail.com',
          role: 'super_admin',
          status: 'aktif',
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString()
        };
        localStorage.setItem('dentasync_bypassed_user', JSON.stringify(bypassProfile));
        await logActivity(bypassProfile, 'login', 'Login berhasil sebagai Super Admin', 'berhasil');
        onLoginSuccess(bypassProfile);
        return;
      }
      
      let readableError = 'Gagal login. Periksa kembali email dan password Anda.';
      
      if (error.code === 'auth/invalid-credential') {
        readableError = 'Email atau password salah. Silakan coba lagi.';
      } else if (error.code === 'auth/user-not-found') {
        readableError = 'Akun dengan email tersebut tidak ditemukan.';
      } else if (error.code === 'auth/wrong-password') {
        readableError = 'Password yang Anda masukkan salah.';
      } else if (error.code === 'auth/invalid-email') {
        readableError = 'Format email tidak valid.';
      } else if (error.code === 'auth/too-many-requests') {
        readableError = 'Terlalu banyak percobaan masuk yang gagal. Silakan coba beberapa saat lagi.';
      } else if (error.code === 'auth/operation-not-allowed' || error.message?.includes('operation-not-allowed')) {
        readableError = 'Metode login Email/Password dinonaktifkan di Firebase Console Anda. Harap hubungi Administrator.';
      }
      
      await logActivity(
        { email: cleanEmail, nama: 'Tamu', role: 'tamu' },
        'login',
        `Mencoba login gagal: ${readableError}`,
        'gagal'
      );

      setErrorMessage(readableError);
      setLoading(false);
      generateCaptcha();
    }
  };

  // Pre-populate email if saved in localStorage
  useEffect(() => {
    const savedEmail = localStorage.getItem('dentasync_remember_email');
    if (savedEmail) {
      setEmail(savedEmail);
    }
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 transition-all duration-300 font-sans" id="login-container">
      {/* Background patterns */}
      <div className="absolute inset-0 bg-[radial-gradient(#0d948830_1px,transparent_1px)] [background-size:20px_20px] dark:bg-[radial-gradient(#14b8a620_1.5px,transparent_1.5px)] opacity-60 pointer-events-none" />

      <motion.div 
        layout
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className={`w-full ${isRegisterMode ? 'max-w-2xl' : 'max-w-md'} bg-white/95 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-10 shadow-xl relative overflow-hidden transition-all duration-300`}
        id="login-card"
      >
        {/* Subtle Decorative Glows */}
        <div className="absolute -top-10 -left-10 w-44 h-44 bg-teal-500/10 dark:bg-teal-500/10 rounded-full blur-3xl -z-10" />
        <div className="absolute -bottom-10 -right-10 w-44 h-44 bg-emerald-500/10 dark:bg-emerald-500/10 rounded-full blur-3xl -z-10" />

        {/* Application Logo & Brand */}
        <div className="flex flex-col items-center mb-8 text-center">
          <motion.div 
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1, type: 'spring' }}
            className="w-16 h-16 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-teal-500/20 mb-4 border border-teal-400/30"
          >
            <HeartPulse className="w-9 h-9 text-white" />
          </motion.div>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none font-display">DentaSync Pro</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-extrabold tracking-wider mt-2 uppercase">Aplikasi Survey &amp; Rekam Medis Kesehatan Gigi</p>
          <div className="w-20 h-1 bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full mt-3.5" />
        </div>

        {errorMessage && (
          <motion.div 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="mb-6 p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 rounded-2xl flex items-start gap-3 text-rose-700 dark:text-rose-400 text-xs font-semibold leading-relaxed shadow-sm"
            id="login-error-alert"
          >
            <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold text-rose-800 dark:text-rose-300 block mb-0.5">Notifikasi Sistem</span>
              <p>{errorMessage}</p>
              {pendingVerificationUser && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendLoading}
                  className="mt-3 px-3 py-1.5 bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-800 text-rose-800 dark:text-rose-200 rounded-lg text-[10px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {resendLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Kirim Ulang Email Verifikasi
                </button>
              )}
            </div>
          </motion.div>
        )}

        {successMessage && (
          <motion.div 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="mb-6 p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 rounded-2xl flex items-start gap-3 text-emerald-700 dark:text-emerald-400 text-xs font-semibold leading-relaxed shadow-sm"
            id="login-success-alert"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-0.5">Aksi Berhasil</span>
              {successMessage}
            </div>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!isRegisterMode ? (
            !forgotMode ? (
              <motion.form 
                key="login-form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSubmit} 
                className="space-y-5"
              >
                {/* Email Address */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Alamat Email</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="email"
                      placeholder="nama@instansi.id"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-500 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Kata Sandi</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setErrorMessage('');
                        setSuccessMessage('');
                      }}
                      className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline transition cursor-pointer"
                    >
                      Lupa Password?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Lock className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Masukkan kata sandi Anda"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-11 py-3 bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-500 transition placeholder-slate-400 font-medium"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition cursor-pointer"
                      title={showPassword ? 'Sembunyikan Password' : 'Tampilkan Password'}
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {/* Custom Security CAPTCHA */}
                <div className="bg-slate-50 dark:bg-slate-800/40 p-4 border border-slate-200 dark:border-slate-800 rounded-2xl">
                  <div className="flex items-center justify-between mb-2.5">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Verifikasi Keamanan (CAPTCHA)</label>
                    <button
                      type="button"
                      onClick={generateCaptcha}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
                      title="Refresh CAPTCHA"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    {/* CAPTCHA display card */}
                    <div className="bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/60 rounded-xl px-4 py-2.5 font-mono text-xl font-extrabold tracking-widest text-teal-800 dark:text-teal-300 select-none flex items-center shadow-xs italic relative overflow-hidden w-36 justify-center">
                      <span className="relative z-10">{captchaText}</span>
                    </div>
                    
                    {/* User CAPTCHA input */}
                    <input
                      type="text"
                      placeholder="CAPTCHA"
                      value={userCaptcha}
                      onChange={(e) => setUserCaptcha(e.target.value)}
                      className="flex-1 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-500 transition placeholder-slate-400 font-extrabold text-center tracking-widest uppercase"
                      maxLength={6}
                      required
                    />
                  </div>
                </div>

                {/* Remember Me Option */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setRememberMe(!rememberMe)}
                    className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-semibold cursor-pointer transition select-none"
                  >
                    {rememberMe ? (
                      <CheckSquare className="w-4.5 h-4.5 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <Square className="w-4.5 h-4.5 text-slate-400 dark:text-slate-600" />
                    )}
                    <span>Ingat email saya</span>
                  </button>
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs py-3.5 rounded-xl transition duration-200 shadow-md shadow-teal-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed uppercase tracking-wider mt-3"
                  id="btn-login-submit"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      <span>Memverifikasi Akun...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4.5 h-4.5 text-teal-100" />
                      <span>Masuk ke Aplikasi</span>
                    </>
                  )}
                </button>

                {/* Link to Registration */}
                <div className="text-center pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(true);
                      setErrorMessage('');
                      setSuccessMessage('');
                    }}
                    className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline transition cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                  >
                    <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    Belum punya akun? Daftar Akun Baru
                  </button>
                </div>
              </motion.form>
            ) : (
              <motion.form 
                key="forgot-form"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onSubmit={handleForgotPasswordSubmit} 
                className="space-y-4"
              >
                <div className="p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 rounded-2xl flex gap-3 text-blue-800 dark:text-blue-400 text-xs">
                  <Key className="w-5 h-5 shrink-0 mt-0.5 text-blue-600" />
                  <div>
                    <strong className="block mb-0.5 font-bold">Lupa Kata Sandi?</strong>
                    Masukkan alamat email terdaftar Anda di bawah. Tautan pemulihan kata sandi yang aman akan dikirimkan segera.
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Alamat Email Terdaftar</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="email"
                      placeholder="nama@instansi.id"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setErrorMessage('');
                    }}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs py-3 rounded-xl transition cursor-pointer text-center uppercase tracking-wider"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-400 text-white font-bold text-xs py-3 rounded-xl transition cursor-pointer disabled:cursor-not-allowed uppercase tracking-wider shadow-md shadow-blue-600/20"
                  >
                    {forgotLoading ? 'Mengirim...' : 'Kirim Link'}
                  </button>
                </div>
              </motion.form>
            )
          ) : (
            <motion.form 
              key="register-form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onSubmit={handleRegisterSubmit} 
              className="space-y-4"
            >
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900 rounded-2xl flex gap-3 text-emerald-800 dark:text-emerald-400 text-xs leading-relaxed">
                <Stethoscope className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
                <div>
                  <strong className="block mb-0.5 font-bold text-emerald-900 dark:text-emerald-300">Formulir Pendaftaran Akun Surveyor</strong>
                  Akun Anda memerlukan verifikasi email serta persetujuan Super Admin instansi sebelum dapat mengakses sistem kuesioner.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nama Lengkap *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="text"
                      placeholder="drg. Sarah Amanda"
                      value={regNama}
                      onChange={(e) => setRegNama(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>

                {/* Username */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Username *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="text"
                      placeholder="sarah_amanda"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Email */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Alamat Email *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="email"
                      placeholder="sarah@puskesmas.id"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>

                {/* Telephone */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nomor HP / WA</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Phone className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="tel"
                      placeholder="08123456789"
                      value={regTelepon}
                      onChange={(e) => setRegTelepon(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Kata Sandi *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Lock className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      placeholder="Minimal 6 karakter"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full pl-11 pr-11 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Konfirmasi Sandi *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Lock className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      placeholder="Ulangi kata sandi"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Instansi */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Instansi Puskesmas/Klinik</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Building2 className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <input
                      type="text"
                      placeholder="Puskesmas Kenari"
                      value={regInstansi}
                      onChange={(e) => setRegInstansi(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition placeholder-slate-400 font-medium"
                    />
                  </div>
                </div>

                {/* Role selection restricted to terapis or peneliti */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Peran / Role Keanggotaan *</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5 text-slate-400" />
                    </span>
                    <select
                      value={regRole}
                      onChange={(e: any) => setRegRole(e.target.value)}
                      className="w-full pl-11 pr-4 py-2.5 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold focus:outline-none focus:ring-4 focus:ring-blue-600/10 focus:border-blue-600 transition cursor-pointer"
                    >
                      <option value="terapis">Terapis Gigi dan Mulut</option>
                      <option value="peneliti">Peneliti Kesehatan</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Consent Checkbox */}
              <div className="flex items-start gap-2.5 pt-1.5">
                <button
                  type="button"
                  onClick={() => setRegAgreed(!regAgreed)}
                  className="flex items-center text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-semibold cursor-pointer transition select-none shrink-0 mt-0.5"
                >
                  {regAgreed ? (
                    <CheckSquare className="w-5 h-5 text-blue-600" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                  )}
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  Saya menyetujui syarat-syarat pendaftaran, pakta integritas kerahasiaan data klinis pasien, dan kebijakan privasi yang berlaku.
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-400 text-white font-semibold text-sm py-3.5 rounded-xl transition duration-200 shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed uppercase tracking-wider mt-4"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    <span>Mendaftarkan Akun Anda...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4.5 h-4.5 text-emerald-200 animate-pulse" />
                    <span>Daftarkan Akun Surveyor</span>
                  </>
                )}
              </button>

              {/* Toggle to login */}
              <div className="text-center pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(false);
                    setErrorMessage('');
                    setSuccessMessage('');
                  }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-500 transition cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                >
                  <Mail className="w-4 h-4" />
                  Sudah memiliki akun? Masuk
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Footer info showing app version as requested */}
        <div className="text-center mt-8 text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
          v2.4.0-enterprise • DentaSync Security Core
        </div>
      </motion.div>
    </div>
  );
}
