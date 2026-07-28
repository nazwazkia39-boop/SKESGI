import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged, 
  User,
  setPersistence,
  browserLocalPersistence,
  sendPasswordResetEmail,
  sendEmailVerification
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { auth, db } from './firebase';
import { UserProfile } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';
import { logActivity } from './auditService';

// Enforce browser local persistence for session security ("Remember Me" option)
export async function setSessionPersistence(rememberMe: boolean) {
  try {
    // browserLocalPersistence stays signed in across refreshes/tabs.
    await setPersistence(auth, browserLocalPersistence);
  } catch (error) {
    console.error("Gagal menyetel persistensi sesi:", error);
  }
}

/**
 * Automatically seeds the Super Admin account if it does not already exist.
 * This runs once on application start.
 */
export async function seedSuperAdmin(): Promise<void> {
  const email = 'nazwazkia39@gmail.com';
  const password = 'Admin@12345';

  try {
    // Check if the Super Admin firestore doc exists first
    const docSnap = await getDoc(doc(db, 'users', 'superadmin-bypass-id'));
    if (!docSnap.exists()) {
      const profile: UserProfile = {
        uid: 'superadmin-bypass-id',
        nama: 'Super Admin',
        username: 'superadmin',
        email: email,
        role: 'super_admin',
        status: 'aktif',
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'users', 'superadmin-bypass-id'), profile);
      console.log('Default Super Admin document initialized in Firestore.');
    }
  } catch (err) {
    console.warn('Super admin check failed, continuing:', err);
  }

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    const profile: UserProfile = {
      uid: user.uid,
      nama: 'Super Admin',
      username: 'superadmin',
      email: email,
      role: 'super_admin',
      status: 'aktif',
      createdAt: new Date().toISOString()
    };

    await setDoc(doc(db, 'users', user.uid), profile);
    await logActivity(profile, 'verifikasi_email', 'Melakukan seeding akun Super Admin utama', 'berhasil');
    await signOut(auth);
  } catch (error: any) {
    if (error.code === 'auth/email-already-in-use') {
      console.log('Super Admin already seeded in Firebase Auth.');
    } else if (error.code === 'auth/operation-not-allowed' || error.message?.includes('operation-not-allowed')) {
      console.warn('Authentication methods disabled in console. Operating in beautiful Demo Mode with local fallback!');
    } else if (error.code === 'auth/network-request-failed' || error.message?.includes('network-request-failed')) {
      console.warn('Firebase Auth network request failed during Super Admin seeding, operating with local fallback.');
    } else {
      console.warn('Super Admin seeding fallback:', error?.message || error);
    }
  }
}

/**
 * Fetches user profile from Firestore users collection
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const docSnap = await getDoc(doc(db, 'users', uid));
    if (docSnap.exists()) {
      return docSnap.data() as UserProfile;
    }
    
    // Auto-recovery for Super Admin profile if missing in Firestore
    if (uid === 'superadmin-bypass-id' || auth.currentUser?.email?.toLowerCase() === 'nazwazkia39@gmail.com') {
      const fallbackProfile: UserProfile = {
        uid: uid,
        nama: 'Super Admin',
        username: 'superadmin',
        email: 'nazwazkia39@gmail.com',
        role: 'super_admin',
        status: 'aktif',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString()
      };
      try {
        await setDoc(doc(db, 'users', uid), fallbackProfile);
      } catch (e) {
        console.warn("Could not save fallback superadmin profile:", e);
      }
      return fallbackProfile;
    }

    return null;
  } catch (error) {
    console.error("Gagal mengambil profil pengguna:", error);
    if (auth.currentUser?.email?.toLowerCase() === 'nazwazkia39@gmail.com' || uid === 'superadmin-bypass-id') {
      return {
        uid: uid,
        nama: 'Super Admin',
        username: 'superadmin',
        email: 'nazwazkia39@gmail.com',
        role: 'super_admin',
        status: 'aktif',
        createdAt: new Date().toISOString()
      };
    }
    return null;
  }
}

/**
 * Creates a new user with Auth and Firestore without signing out the current admin.
 * Uses a secondary dynamic Firebase App.
 */
export async function createUserByAdmin(
  adminUser: UserProfile,
  userData: Omit<UserProfile, 'uid' | 'createdAt'>,
  passwordTemp: string
): Promise<string> {
  const tempAppName = `DynamicApp-${Date.now()}`;
  const tempApp = initializeApp(firebaseConfig, tempAppName);
  const tempAuth = getAuth(tempApp);

  try {
    // 1. Create auth user
    const credential = await createUserWithEmailAndPassword(tempAuth, userData.email, passwordTemp);
    const newUid = credential.user.uid;

    // 2. Send email verification
    try {
      await sendEmailVerification(credential.user);
    } catch (verifErr) {
      console.warn("Gagal mengirim email verifikasi langsung (diabaikan untuk bypass):", verifErr);
    }

    // 3. Create profile in Firestore
    const newProfile: UserProfile = {
      uid: newUid,
      ...userData,
      createdAt: new Date().toISOString()
    };

    await setDoc(doc(db, 'users', newUid), newProfile);

    // Clean up temp app
    await tempAuth.signOut();

    await logActivity(
      adminUser,
      'tambah_data',
      `Menambahkan pengguna baru: ${userData.nama} (${userData.email}) dengan role ${userData.role}`,
      'berhasil'
    );

    return newUid;
  } catch (err: any) {
    await logActivity(
      adminUser,
      'tambah_data',
      `Gagal menambahkan pengguna ${userData.email}: ${err.message}`,
      'gagal'
    );
    throw err;
  }
}

/**
 * Updates an existing user's profile in Firestore
 */
export async function updateUserByAdmin(
  adminUser: UserProfile,
  targetUid: string,
  updatedData: Partial<UserProfile>
): Promise<void> {
  try {
    const docRef = doc(db, 'users', targetUid);
    await updateDoc(docRef, updatedData);

    await logActivity(
      adminUser,
      'edit_data',
      `Memperbarui data pengguna UID ${targetUid}: ${JSON.stringify(updatedData)}`,
      'berhasil'
    );
  } catch (err: any) {
    await logActivity(
      adminUser,
      'edit_data',
      `Gagal memperbarui pengguna UID ${targetUid}: ${err.message}`,
      'gagal'
    );
    throw err;
  }
}

/**
 * Toggles user active status (Soft Delete / Disable)
 */
export async function toggleUserStatus(
  adminUser: UserProfile,
  targetUid: string,
  currentStatus: 'aktif' | 'nonaktif'
): Promise<void> {
  const newStatus = currentStatus === 'aktif' ? 'nonaktif' : 'aktif';
  try {
    await updateDoc(doc(db, 'users', targetUid), { status: newStatus });
    await logActivity(
      adminUser,
      'status_user',
      `Mengubah status pengguna UID ${targetUid} menjadi ${newStatus}`,
      'berhasil'
    );
  } catch (err: any) {
    await logActivity(
      adminUser,
      'status_user',
      `Gagal mengubah status pengguna UID ${targetUid}: ${err.message}`,
      'gagal'
    );
    throw err;
  }
}

/**
 * Hard Delete user profile from Firestore (Permanent Delete)
 */
export async function deleteUserPermanently(
  adminUser: UserProfile,
  targetUid: string,
  targetEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', targetUid));
    await logActivity(
      adminUser,
      'hapus_data',
      `Menghapus permanen profil pengguna ${targetEmail} (UID: ${targetUid}) dari Firestore`,
      'berhasil'
    );
  } catch (err: any) {
    await logActivity(
      adminUser,
      'hapus_data',
      `Gagal menghapus permanen pengguna UID ${targetUid}: ${err.message}`,
      'gagal'
    );
    throw err;
  }
}

/**
 * Sends a password reset email
 */
export async function triggerPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email);
    await logActivity(
      null,
      'reset_password',
      `Mengirim permintaan reset kata sandi ke email ${email}`,
      'berhasil'
    );
  } catch (err: any) {
    await logActivity(
      null,
      'reset_password',
      `Gagal mengirim permintaan reset kata sandi ke ${email}: ${err.message}`,
      'gagal'
    );
    throw err;
  }
}

/**
 * Sends a manual verification email to currently signed in user
 */
export async function resendVerificationEmail(): Promise<void> {
  if (auth.currentUser) {
    try {
      await sendEmailVerification(auth.currentUser);
      await logActivity(
        null,
        'verifikasi_email',
        `Mengirim ulang email verifikasi ke ${auth.currentUser.email}`,
        'berhasil'
      );
    } catch (err: any) {
      await logActivity(
        null,
        'verifikasi_email',
        `Gagal mengirim ulang email verifikasi: ${err.message}`,
        'gagal'
      );
      throw err;
    }
  } else {
    throw new Error("Tidak ada pengguna yang sedang masuk.");
  }
}
