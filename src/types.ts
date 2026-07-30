export interface DeciduousTeethState {
  sehat: number;                     // Sehat
  karies: number;                    // Gigi Berlubang/Karies (d)
  dicabutKaries: number;             // Gigi dicabut karena karies (e)
  tumpatanKaries: number;            // Tumpatan dengan karies
  tumpatanTanpaKaries: number;       // Tumpatan tanpa karies (f)
  dicabutSebabLain: number;          // Gigi dicabut karena sebab lain
  fissureSealant: number;            // Fissure Sealant
  protesaCekat: number;              // Protesa cekat/mahkota cekat/implan/veneer
  tidakTumbuh: number;               // Gigi tidak tumbuh
  lainLain: number;                  // Lain-lain
}

export interface PermanentTeethState {
  sehat: number;                     // Sehat
  karies: number;                    // Gigi Berlubang/Karies (D)
  dicabutKaries: number;             // Gigi dicabut karena karies (M)
  tumpatanKaries: number;            // Tumpatan dengan karies
  tumpatanTanpaKaries: number;       // Tumpatan tanpa karies (F)
  dicabutSebabLain: number;          // Gigi dicabut karena sebab lain
  fissureSealant: number;            // Fissure Sealant
  protesaCekat: number;              // Protesa cekat/mahkota cekat/implan/veneer
  tidakTumbuh: number;               // Gigi tidak tumbuh
  lainLain: number;                  // Lain-lain
}

export interface MukosaState {
  gusiBerdarah: boolean;             // Gusi berdarah
  lesiMukosaOral: boolean;           // Lesi Mukosa Oral
}

export interface TindakLanjutState {
  perluPerawatanSegera: boolean;     // Perlu perawatan segera
  perluPerawatanTidakSegera: boolean; // Perlu perawatan tidak segera
  perluDirujuk: boolean;             // Perlu dirujuk
  dirujukKe: 'puskesmas' | 'rs_umum' | 'rsgm_rskgm' | 'klinik_pratama' | 'klinik_utama' | 'tidak_dirujuk';
}

export interface PlaqueAnalysisResult {
  imageUrl?: string;
  plaqueCoveragePercent: number; // e.g., 35.4
  plaqueCategory: 'Baik' | 'Sedang' | 'Buruk';
  statusOHIS: string; // e.g. "Sedang (20% - 50%)"
  analysisTimestamp: string; // ISO string
  detectedAreasCount: number;
  debrisIndex?: number;
  calculusIndex?: number;
  recommendations: string[];
  notes?: string;
  attachedToPatientName?: string;
}

export interface RespondentData {
  id?: string;
  nama: string;
  tanggalInput: string; // ISO String or YYYY-MM-DD
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  umur: number;
  kelompokUmur: '5-10' | '10-18' | '18-60' | '60+'; // 'Antara 5-10 tahun', 'Antara 10-18 tahun', 'Antara 18-60 tahun', '60 tahun ke atas'
  pendidikan: 'SD' | 'SMP' | 'SMA' | 'Diploma' | 'S1/D4' | 'S2' | 'S3' | 'Tidak Sekolah';
  pekerjaan: 'ASN/PNS/PPPK' | 'TNI/POLRI' | 'PEGAWAI BUMN' | 'PEGAWAI SWASTA' | 'WIRASWASTA/WIRAUSAHA' | 'PELAJAR/MAHASISWA' | 'PENGURUS/IBU RUMAH TANGGA' | 'ASISTEN RUMAH TANGGA' | 'TIDAK BEKERJA';
  alamat?: string;
  telepon?: string;
  
  // Dental states
  gigiSulung: DeciduousTeethState;
  gigiTetap: PermanentTeethState;
  teethStatus?: Record<string, string>;
  
  // Indices (calculated)
  deft: number; // d + e + f
  dmft: number; // D + M + F
  
  // Mukosa & RTL
  mukosa: MukosaState;
  tindakLanjut: TindakLanjutState;
  
  // OHI-S State (Optional for backwards compatibility)
  ohis?: {
    debris: {
      tooth16: number;
      tooth11: number;
      tooth26: number;
      tooth36: number;
      tooth31: number;
      tooth46: number;
    };
    calculus: {
      tooth16: number;
      tooth11: number;
      tooth26: number;
      tooth36: number;
      tooth31: number;
      tooth46: number;
    };
    dis: number; // Debris Index
    cis: number; // Calculus Index
    ohisScore: number; // Total OHI-S
    kategori: 'Baik' | 'Sedang' | 'Buruk';
  };

  // Quigley-Hein Plaque Index (Turesky et al. modification)
  plaqueIndexQuigleyHein?: {
    scores: Record<string, number>;
    totalScore: number;
    examinedSurfacesCount: number;
    plaqueIndexScore: number;
    kategori: 'Bersih / Baik' | 'Kurang Bersih / Perlu Ditingkatkan';
  };

  // Informed Consent State
  consent?: {
    approved: boolean;
    approvedName: string;
    relationship: string;
    examinerName: string;
    timestamp: string;
    signatureBase64: string;
  };

  // Diagnosis, Tindakan, Edukasi
  diagnosis?: string;
  tindakan?: string;
  edukasi?: string;

  // AI Plaque Detection Result
  plaqueAnalysis?: PlaqueAnalysisResult;

  // Metadata
  createdBy: string; // User email or "Anonim"
  createdAt: any;    // Firestore Timestamp or Date
}

export interface SurveySession {
  id: string;
  name: string;
  passcode: string;
  createdAt: any;
  createdBy: string;
}

export interface UserProfile {
  uid: string;
  nama: string;
  username: string;
  email: string;
  role: 'super_admin' | 'admin' | 'terapis' | 'peneliti';
  status: 'aktif' | 'nonaktif';
  createdAt?: string;
  lastLoginAt?: string;
  telepon?: string;
  instansi?: string;
}

export interface AuditLog {
  id?: string;
  userEmail: string;
  userName: string;
  userRole: string;
  activity: 'login' | 'logout' | 'tambah_data' | 'edit_data' | 'hapus_data' | 'ekspor_laporan' | 'impor_data' | 'backup' | 'restore' | 'reset_password' | 'verifikasi_email' | 'perubahan_pengaturan' | 'status_user';
  details: string;
  status: 'berhasil' | 'gagal';
  timestamp: string; // ISO String
  ipAddress?: string;
  device?: string;
}

export interface PatientReferral {
  id?: string;
  noRujukan: string; // Format: RUJ-YYYY-XXXX
  tanggal: string;
  namaPasien: string;
  nik?: string;
  umur: number;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  alamat: string;
  hasilPemeriksaan: string;
  diagnosis: string;
  alasanRujukan: string;
  tujuanRujukan: string;
  prioritas: 'Normal' | 'Mendesak';
  namaPemeriksa: string;
  pemeriksaEmail: string;
  catatan?: string;
  status: 'Draft' | 'Terkirim' | 'Diterima' | 'Selesai';
  createdAt: string;
}

