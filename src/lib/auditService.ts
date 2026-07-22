import { collection, addDoc } from 'firebase/firestore';
import { db } from './firebase';
import { AuditLog, UserProfile } from '../types';

let cachedIp: string | null = null;

// Real async fetching of IP
async function getIpAddress(): Promise<string> {
  if (cachedIp) return cachedIp;
  try {
    const res = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(2000) });
    const data = await res.json();
    cachedIp = data.ip;
    return data.ip;
  } catch (err) {
    return '127.0.0.1'; // local fallback
  }
}

function getBrowserInfo(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Safari') && !ua.includes('Chrome')) return 'Safari';
  if (ua.includes('Edge')) return 'Edge';
  return 'Browser Desktop/Mobile';
}

/**
 * Creates an audit log entry in Cloud Firestore 'audit_logs' collection.
 */
export async function logActivity(
  user: UserProfile | { email: string; nama: string; role: string } | null,
  activity: AuditLog['activity'],
  details: string,
  status: 'berhasil' | 'gagal'
): Promise<void> {
  try {
    const ip = await getIpAddress();
    const device = getBrowserInfo();

    const log: AuditLog = {
      userEmail: user?.email || 'anonim@dentasync.com',
      userName: user?.nama || 'Pengunjung Anonim',
      userRole: user?.role || 'tamu',
      activity,
      details,
      status,
      timestamp: new Date().toISOString(),
      ipAddress: ip,
      device: device
    };

    await addDoc(collection(db, 'audit_logs'), log);
  } catch (error) {
    console.error('Gagal menulis log audit:', error);
  }
}
