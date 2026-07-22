import React, { useState, useEffect, useRef } from 'react';
import { 
  Save, 
  RefreshCw, 
  Smile, 
  ShieldAlert, 
  HeartPulse, 
  Activity, 
  UserPlus, 
  Sparkles, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  AlertCircle, 
  FileText, 
  CheckCircle2, 
  Wifi, 
  WifiOff, 
  ChevronRight, 
  ChevronLeft 
} from 'lucide-react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { RespondentData, DeciduousTeethState, PermanentTeethState } from '../types';
import Odontogram from './Odontogram';
import InformedConsent from './InformedConsent';

interface DentalFormProps {
  onSaveRespondent: (data: Omit<RespondentData, 'id' | 'createdAt' | 'createdBy'>) => Promise<void>;
  nextRespondentNumber: number;
}

const initialGSState: DeciduousTeethState = {
  sehat: 0,
  karies: 0,
  dicabutKaries: 0,
  tumpatanKaries: 0,
  tumpatanTanpaKaries: 0,
  dicabutSebabLain: 0,
  fissureSealant: 0,
  protesaCekat: 0,
  tidakTumbuh: 0,
  lainLain: 0
};

const initialGTState: PermanentTeethState = {
  sehat: 28,
  karies: 0,
  dicabutKaries: 0,
  tumpatanKaries: 0,
  tumpatanTanpaKaries: 0,
  dicabutSebabLain: 0,
  fissureSealant: 0,
  protesaCekat: 0,
  tidakTumbuh: 0,
  lainLain: 0
};

// Index teeth names for OHI-S
const OHIS_TEETH = [
  { key: 'tooth16', label: '16 (Molar Kanan Atas)' },
  { key: 'tooth11', label: '11 (Insisivus Kanan Atas)' },
  { key: 'tooth26', label: '26 (Molar Kiri Atas)' },
  { key: 'tooth36', label: '36 (Molar Kiri Bawah)' },
  { key: 'tooth31', label: '31 (Insisivus Kiri Bawah)' },
  { key: 'tooth46', label: '46 (Molar Kanan Bawah)' }
];

const generateTeethForAge = (age: number) => {
  const status: Record<string, string> = {};
  const upperRightPerm = ['18', '17', '16', '15', '14', '13', '12', '11'];
  const upperLeftPerm = ['21', '22', '23', '24', '25', '26', '27', '28'];
  const lowerRightPerm = ['48', '47', '46', '45', '44', '43', '42', '41'];
  const lowerLeftPerm = ['31', '32', '33', '34', '35', '36', '37', '38'];
  const permanentTeeth = [...upperRightPerm, ...upperLeftPerm, ...lowerRightPerm, ...lowerLeftPerm];

  const upperRightDecid = ['55', '54', '53', '52', '51'];
  const upperLeftDecid = ['61', '62', '63', '64', '65'];
  const lowerRightDecid = ['85', '84', '83', '82', '81'];
  const lowerLeftDecid = ['71', '72', '73', '74', '75'];
  const deciduousTeeth = [...upperRightDecid, ...upperLeftDecid, ...lowerRightDecid, ...lowerLeftDecid];

  if (age <= 5) {
    permanentTeeth.forEach(num => { status[num] = '8'; });
    deciduousTeeth.forEach(num => { status[num] = 'A'; });
  } else if (age > 5 && age <= 10) {
    const eruptedPerm = ['11', '12', '16', '21', '22', '26', '31', '32', '36', '41', '42', '46'];
    permanentTeeth.forEach(num => {
      status[num] = eruptedPerm.includes(num) ? '0' : '8';
    });
    deciduousTeeth.forEach(num => { status[num] = 'A'; });
  } else if (age > 10 && age <= 15) {
    deciduousTeeth.forEach(num => { status[num] = 'I'; });
    permanentTeeth.forEach(num => {
      status[num] = ['18', '28', '38', '48'].includes(num) ? '8' : '0';
    });
  } else {
    deciduousTeeth.forEach(num => { status[num] = 'I'; });
    permanentTeeth.forEach(num => { status[num] = '0'; });
  }
  return status;
};

export default function DentalForm({ onSaveRespondent, nextRespondentNumber }: DentalFormProps) {
  // Wizard state (Steps 1 to 5)
  const [wizardStep, setWizardStep] = useState(1);
  
  // Auto-save Status Indicator
  const [savingStatus, setSavingStatus] = useState<'saving' | 'saved_local' | 'synced_cloud' | 'offline'>('synced_cloud');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Step 1: Informed Consent
  const [consent, setConsent] = useState<{
    approved: boolean;
    approvedName: string;
    relationship: string;
    examinerName: string;
    timestamp: string;
    signatureBase64: string;
  } | null>(null);

  // Step 2: Identitas
  const [nama, setNama] = useState('');
  const [umur, setUmur] = useState<number>(8);
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [pendidikan, setPendidikan] = useState<RespondentData['pendidikan']>('SD');
  const [pekerjaan, setPekerjaan] = useState<RespondentData['pekerjaan']>('PELAJAR/MAHASISWA');
  
  // Step 3: Teeth Status mapping (Odontogram)
  const [teethStatus, setTeethStatus] = useState<Record<string, string>>(() => generateTeethForAge(8));
  const [gigiSulung, setGigiSulung] = useState<DeciduousTeethState>({ ...initialGSState });
  const [gigiTetap, setGigiTetap] = useState<PermanentTeethState>({ ...initialGTState });
  
  // Step 4: OHI-S Debris & Calculus Inputs
  const [ohisDebris, setOhisDebris] = useState<Record<string, number>>({
    tooth16: 0, tooth11: 0, tooth26: 0, tooth36: 0, tooth31: 0, tooth46: 0
  });
  const [ohisCalculus, setOhisCalculus] = useState<Record<string, number>>({
    tooth16: 0, tooth11: 0, tooth26: 0, tooth36: 0, tooth31: 0, tooth46: 0
  });

  // Step 5: Mukosa, RTL, & clinical details
  const [gusiBerdarah, setGusiBerdarah] = useState(false);
  const [lesiMukosaOral, setLesiMukosaOral] = useState(false);
  
  const [perluPerawatanSegera, setPerluPerawatanSegera] = useState(false);
  const [perluPerawatanTidakSegera, setPerluPerawatanTidakSegera] = useState(false);
  const [perluDirujuk, setPerluDirujuk] = useState(false);
  const [dirujukKe, setDirujukKe] = useState<RespondentData['tindakLanjut']['dirujukKe']>('tidak_dirujuk');

  const [diagnosis, setDiagnosis] = useState('');
  const [tindakan, setTindakan] = useState('');
  const [edukasi, setEdukasi] = useState('');

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  // Voice Command States
  const [voiceActive, setVoiceActive] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [voiceLog, setVoiceLog] = useState<string[]>([]);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [showVoiceGuide, setShowVoiceGuide] = useState(false);

  // Ref to handle debouncing of Cloud Auto-Save
  const cloudSyncTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Indonesian spoken numbers to digits dictionary
  const numWordsMap: Record<string, string> = {
    'nol': '0', 'satu': '1', 'dua': '2', 'tiga': '3', 'empat': '4',
    'lima': '5', 'enam': '6', 'tujuh': '7', 'delapan': '8', 'sembilan': '9'
  };

  const STATUS_KEYWORDS = [
    { phrase: 'sehat', codePerm: '0', codeDecid: 'A' },
    { phrase: 'normal', codePerm: '0', codeDecid: 'A' },
    { phrase: 'karies', codePerm: '1', codeDecid: 'B' },
    { phrase: 'berlubang', codePerm: '1', codeDecid: 'B' },
    { phrase: 'lubang', codePerm: '1', codeDecid: 'B' },
    { phrase: 'tumpat karies', codePerm: '2', codeDecid: 'C' },
    { phrase: 'tambal karies', codePerm: '2', codeDecid: 'C' },
    { phrase: 'tumpatan', codePerm: '3', codeDecid: 'D' },
    { phrase: 'tambalan', codePerm: '3', codeDecid: 'D' },
    { phrase: 'tambal', codePerm: '3', codeDecid: 'D' },
    { phrase: 'cabut karies', codePerm: '4', codeDecid: 'E' },
    { phrase: 'dicabut karies', codePerm: '4', codeDecid: 'E' },
    { phrase: 'cabut lain', codePerm: '5', codeDecid: 'F' },
    { phrase: 'dicabut sebab lain', codePerm: '5', codeDecid: 'F' },
    { phrase: 'dicabut lain', codePerm: '5', codeDecid: 'F' },
    { phrase: 'fissure sealant', codePerm: '6', codeDecid: 'G' },
    { phrase: 'sealant', codePerm: '6', codeDecid: 'G' },
    { phrase: 'protesa', codePerm: '7', codeDecid: 'H' },
    { phrase: 'mahkota', codePerm: '7', codeDecid: 'H' },
    { phrase: 'crown', codePerm: '7', codeDecid: 'H' },
    { phrase: 'tidak tumbuh', codePerm: '8', codeDecid: 'I' },
    { phrase: 'tidak ada', codePerm: '8', codeDecid: 'I' },
    { phrase: 'belum tumbuh', codePerm: '8', codeDecid: 'I' },
    { phrase: 'agenesis', codePerm: '8', codeDecid: 'I' },
    { phrase: 'lain-lain', codePerm: '9', codeDecid: 'J' },
    { phrase: 'lain lain', codePerm: '9', codeDecid: 'J' }
  ];

  const speakFeedback = (text: string) => {
    if (!ttsEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.error(err);
    }
  };

  const cleanSpokenText = (text: string): string => {
    let cleaned = text.toLowerCase().trim();
    cleaned = cleaned.replace(/sebelas/g, '11');
    cleaned = cleaned.replace(/dua belas/g, '12');
    cleaned = cleaned.replace(/tiga belas/g, '13');
    cleaned = cleaned.replace(/empat belas/g, '14');
    cleaned = cleaned.replace(/lima belas/g, '15');
    cleaned = cleaned.replace(/enam belas/g, '16');
    cleaned = cleaned.replace(/tujuh belas/g, '17');
    cleaned = cleaned.replace(/delapan belas/g, '18');

    cleaned = cleaned.replace(/dua puluh (\w+)/g, (m, p1) => '2' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/dua puluh/g, '20');
    cleaned = cleaned.replace(/tiga puluh (\w+)/g, (m, p1) => '3' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/tiga puluh/g, '30');
    cleaned = cleaned.replace(/empat puluh (\w+)/g, (m, p1) => '4' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/empat puluh/g, '40');
    cleaned = cleaned.replace(/lima puluh (\w+)/g, (m, p1) => '5' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/lima puluh/g, '50');
    cleaned = cleaned.replace(/enam puluh (\w+)/g, (m, p1) => '6' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/enam puluh/g, '60');
    cleaned = cleaned.replace(/tujuh puluh (\w+)/g, (m, p1) => '7' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/tujuh puluh/g, '70');
    cleaned = cleaned.replace(/delapan puluh (\w+)/g, (m, p1) => '8' + (numWordsMap[p1] || ''));
    cleaned = cleaned.replace(/delapan puluh/g, '80');

    Object.entries(numWordsMap).forEach(([word, digit]) => {
      const regex = new RegExp(`\\b${word}\\b`, 'g');
      cleaned = cleaned.replace(regex, digit);
    });

    cleaned = cleaned.replace(/(\d)\s+(\d)/g, '$1$2');
    return cleaned;
  };

  const handleVoiceCommand = (rawText: string) => {
    const cleaned = cleanSpokenText(rawText);
    console.log("Voice command:", cleaned);

    if (cleaned.includes("simpan") || cleaned.includes("selesai")) {
      setVoiceLog(prev => [`Simpan data survei`, ...prev.slice(0, 4)]);
      speakFeedback("Menyimpan data survei");
      const btn = document.getElementById("submit-btn-form");
      if (btn) btn.click();
      return;
    }

    if (cleaned.includes("gusi berdarah")) {
      setGusiBerdarah(true);
      setVoiceLog(prev => [`Gusi berdarah diaktifkan`, ...prev.slice(0, 4)]);
      speakFeedback("Gusi berdarah aktif");
      return;
    }
    if (cleaned.includes("gusi normal") || cleaned.includes("gusi sehat")) {
      setGusiBerdarah(false);
      setVoiceLog(prev => [`Gusi berdarah dinonaktifkan`, ...prev.slice(0, 4)]);
      speakFeedback("Gusi sehat");
      return;
    }

    const toothMatch = cleaned.match(/\b(18|17|16|15|14|13|12|11|21|22|23|24|25|26|27|28|31|32|33|34|35|36|37|38|41|42|43|44|45|46|47|48|55|54|53|52|51|61|62|63|64|65|71|72|73|74|75|85|84|83|82|81)\b/);
    if (toothMatch) {
      const toothNum = toothMatch[1];
      const isDeciduous = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65', '71', '72', '73', '74', '75', '85', '84', '83', '82', '81'].includes(toothNum);

      let matchedCode: string | null = null;
      let matchedLabel = '';

      for (const kw of STATUS_KEYWORDS) {
        if (cleaned.includes(kw.phrase)) {
          matchedCode = isDeciduous ? kw.codeDecid : kw.codePerm;
          matchedLabel = kw.phrase;
          break;
        }
      }

      if (matchedCode) {
        setTeethStatus(prev => ({ ...prev, [toothNum]: matchedCode! }));
        setVoiceLog(prev => [`Gigi ${toothNum} diset ke ${matchedLabel}`, ...prev.slice(0, 4)]);
        speakFeedback(`Gigi ${toothNum} ${matchedLabel}`);
        return;
      }
    }
  };

  // Monitor network connection
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSavingStatus('saving');
      // Trigger instant cloud sync of what is currently in local state
      triggerCloudSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSavingStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [nama, umur, jenisKelamin, pendidikan, pekerjaan, teethStatus, ohisDebris, ohisCalculus, gusiBerdarah, lesiMukosaOral, perluPerawatanSegera, perluPerawatanTidakSegera, perluDirujuk, dirujukKe, consent, diagnosis, tindakan, edukasi]);

  // Handle voice recognition setup
  useEffect(() => {
    if (!voiceActive) return;
    let active = true;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Browser Anda tidak mendukung Web Speech API.");
      setVoiceActive(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'id-ID';

    recognition.onresult = (event: any) => {
      if (!active) return;
      const resultText = event.results[0][0].transcript || '';
      setTranscript(resultText);
      handleVoiceCommand(resultText);
    };

    recognition.onerror = (event: any) => {
      if (!active) return;
      if (event.error === 'not-allowed') {
        active = false;
        setVoiceActive(false);
        setVoiceLog(prev => [`Izin mikrofon ditolak`, ...prev.slice(0, 4)]);
      }
    };

    recognition.onend = () => {
      if (active && voiceActive) {
        setTimeout(() => {
          if (active && voiceActive) {
            try { recognition.start(); } catch (e) {}
          }
        }, 400);
      }
    };

    try { recognition.start(); } catch (e) {}
    return () => {
      active = false;
      try { recognition.abort(); } catch (e) {}
    };
  }, [voiceActive]);

  // Autofill name from history selection
  useEffect(() => {
    const handleAutofillEvent = () => {
      const autofillName = localStorage.getItem('dentasync_autofill_patient_name');
      if (autofillName) {
        setNama(autofillName);
        localStorage.removeItem('dentasync_autofill_patient_name');
        setWizardStep(2); // Jump to demographic section directly!
      }
    };

    window.addEventListener('dentasync_autofill', handleAutofillEvent);
    // Initial check
    handleAutofillEvent();

    return () => {
      window.removeEventListener('dentasync_autofill', handleAutofillEvent);
    };
  }, []);

  // Restore draft on mount
  useEffect(() => {
    const draftStr = localStorage.getItem('dentasync_form_draft');
    if (draftStr) {
      try {
        const draft = JSON.parse(draftStr);
        if (draft.nama) setNama(draft.nama);
        if (draft.umur) setUmur(draft.umur);
        if (draft.jenisKelamin) setJenisKelamin(draft.jenisKelamin);
        if (draft.pendidikan) setPendidikan(draft.pendidikan);
        if (draft.pekerjaan) setPekerjaan(draft.pekerjaan);
        if (draft.teethStatus) setTeethStatus(draft.teethStatus);
        if (draft.ohisDebris) setOhisDebris(draft.ohisDebris);
        if (draft.ohisCalculus) setOhisCalculus(draft.ohisCalculus);
        if (draft.gusiBerdarah !== undefined) setGusiBerdarah(draft.gusiBerdarah);
        if (draft.lesiMukosaOral !== undefined) setLesiMukosaOral(draft.lesiMukosaOral);
        if (draft.perluPerawatanSegera !== undefined) setPerluPerawatanSegera(draft.perluPerawatanSegera);
        if (draft.perluPerawatanTidakSegera !== undefined) setPerluPerawatanTidakSegera(draft.perluPerawatanTidakSegera);
        if (draft.perluDirujuk !== undefined) setPerluDirujuk(draft.perluDirujuk);
        if (draft.dirujukKe) setDirujukKe(draft.dirujukKe);
        if (draft.consent) setConsent(draft.consent);
        if (draft.diagnosis) setDiagnosis(draft.diagnosis);
        if (draft.tindakan) setTindakan(draft.tindakan);
        if (draft.edukasi) setEdukasi(draft.edukasi);
        if (draft.wizardStep) setWizardStep(draft.wizardStep);
      } catch (err) {
        console.error("Gagal meload draft", err);
      }
    } else {
      setNama(`Responden #${nextRespondentNumber}`);
    }
  }, [nextRespondentNumber]);

  // Sync teethStatus to aggregates
  useEffect(() => {
    const sulung: DeciduousTeethState = { ...initialGSState };
    const tetap: PermanentTeethState = { ...initialGTState };

    const upperRightPerm = ['18', '17', '16', '15', '14', '13', '12', '11'];
    const upperLeftPerm = ['21', '22', '23', '24', '25', '26', '27', '28'];
    const lowerRightPerm = ['48', '47', '46', '45', '44', '43', '42', '41'];
    const lowerLeftPerm = ['31', '32', '33', '34', '35', '36', '37', '38'];
    const permanentTeeth = [...upperRightPerm, ...upperLeftPerm, ...lowerRightPerm, ...lowerLeftPerm];

    const upperRightDecid = ['55', '54', '53', '52', '51'];
    const upperLeftDecid = ['61', '62', '63', '64', '65'];
    const lowerRightDecid = ['85', '84', '83', '82', '81'];
    const lowerLeftDecid = ['71', '72', '73', '74', '75'];
    const deciduousTeeth = [...upperRightDecid, ...upperLeftDecid, ...lowerRightDecid, ...lowerLeftDecid];

    const permMap: Record<string, keyof PermanentTeethState> = {
      '0': 'sehat', '1': 'karies', '2': 'tumpatanKaries', '3': 'tumpatanTanpaKaries',
      '4': 'dicabutKaries', '5': 'dicabutSebabLain', '6': 'fissureSealant',
      '7': 'protesaCekat', '8': 'tidakTumbuh', '9': 'lainLain'
    };

    const decidMap: Record<string, keyof DeciduousTeethState> = {
      'A': 'sehat', 'B': 'karies', 'C': 'tumpatanKaries', 'D': 'tumpatanTanpaKaries',
      'E': 'dicabutKaries', 'F': 'dicabutSebabLain', 'G': 'fissureSealant',
      'H': 'protesaCekat', 'I': 'tidakTumbuh', 'J': 'lainLain'
    };

    permanentTeeth.forEach(num => {
      const code = teethStatus[num] || '0';
      const field = permMap[code];
      if (field) tetap[field]++;
    });

    deciduousTeeth.forEach(num => {
      const code = teethStatus[num] || 'A';
      const field = decidMap[code];
      if (field) sulung[field]++;
    });

    setGigiSulung(sulung);
    setGigiTetap(tetap);
  }, [teethStatus]);

  // OHI-S live calculations
  const ohisCalculations = React.useMemo(() => {
    let debrisSum = 0;
    let debrisCount = 0;
    let calculusSum = 0;
    let calculusCount = 0;

    Object.entries(ohisDebris).forEach(([key, val]) => {
      const numVal = val as number;
      if (numVal !== -1) { // -1 means missing/not examined
        debrisSum += numVal;
        debrisCount++;
      }
    });

    Object.entries(ohisCalculus).forEach(([key, val]) => {
      const numVal = val as number;
      if (numVal !== -1) {
        calculusSum += numVal;
        calculusCount++;
      }
    });

    const dis = debrisCount > 0 ? debrisSum / debrisCount : 0;
    const cis = calculusCount > 0 ? calculusSum / calculusCount : 0;
    const ohisScore = dis + cis;

    let kategori: 'Baik' | 'Sedang' | 'Buruk' = 'Baik';
    if (ohisScore <= 1.2) kategori = 'Baik';
    else if (ohisScore <= 3.0) kategori = 'Sedang';
    else kategori = 'Buruk';

    return { dis, cis, ohisScore, kategori };
  }, [ohisDebris, ohisCalculus]);

  // DMF-T and def-t live counters
  const deft = (gigiSulung.karies || 0) + (gigiSulung.dicabutKaries || 0) + (gigiSulung.tumpatanTanpaKaries || 0);
  const dmft = (gigiTetap.karies || 0) + (gigiTetap.dicabutKaries || 0) + (gigiTetap.tumpatanTanpaKaries || 0);

  // Auto-Save side effects (Triggered on any state change)
  useEffect(() => {
    const payload = {
      nama, umur, jenisKelamin, pendidikan, pekerjaan, teethStatus,
      ohisDebris, ohisCalculus, gusiBerdarah, lesiMukosaOral,
      perluPerawatanSegera, perluPerawatanTidakSegera, perluDirujuk, dirujukKe,
      consent, diagnosis, tindakan, edukasi, wizardStep
    };

    // 1. Save locally instantly
    localStorage.setItem('dentasync_form_draft', JSON.stringify(payload));
    setSavingStatus('saved_local');

    // 2. Debounce Cloud Syncing
    if (cloudSyncTimeoutRef.current) clearTimeout(cloudSyncTimeoutRef.current);
    
    if (isOnline) {
      cloudSyncTimeoutRef.current = setTimeout(() => {
        triggerCloudSync(payload);
      }, 1500);
    } else {
      setSavingStatus('offline');
    }

    return () => {
      if (cloudSyncTimeoutRef.current) clearTimeout(cloudSyncTimeoutRef.current);
    };
  }, [nama, umur, jenisKelamin, pendidikan, pekerjaan, teethStatus, ohisDebris, ohisCalculus, gusiBerdarah, lesiMukosaOral, perluPerawatanSegera, perluPerawatanTidakSegera, perluDirujuk, dirujukKe, consent, diagnosis, tindakan, edukasi, wizardStep, isOnline]);

  const triggerCloudSync = async (customPayload?: any) => {
    if (!navigator.onLine) {
      setSavingStatus('offline');
      return;
    }

    setSavingStatus('saving');
    try {
      const payload = customPayload || {
        nama, umur, jenisKelamin, pendidikan, pekerjaan, teethStatus,
        ohisDebris, ohisCalculus, gusiBerdarah, lesiMukosaOral,
        perluPerawatanSegera, perluPerawatanTidakSegera, perluDirujuk, dirujukKe,
        consent, diagnosis, tindakan, edukasi, wizardStep
      };

      const docId = auth.currentUser?.email ? auth.currentUser.email.replace(/[^a-zA-Z0-9]/g, '_') : 'anonim_draft';
      const draftRef = doc(db, 'drafts', docId);
      
      await setDoc(draftRef, {
        ...payload,
        updatedAt: new Date().toISOString()
      });
      setSavingStatus('synced_cloud');
    } catch (err) {
      console.error("Gagal sinkron draft ke cloud:", err);
      setSavingStatus('saved_local');
    }
  };

  const getAgeGroupValue = (val: number): RespondentData['kelompokUmur'] => {
    if (val >= 5 && val <= 10) return '5-10';
    if (val > 10 && val <= 18) return '10-18';
    if (val > 18 && val <= 60) return '18-60';
    return '60+';
  };

  const handleAgeChange = (val: number) => {
    setUmur(val);
    if (val <= 5) {
      setPendidikan('Tidak Sekolah');
      setPekerjaan('TIDAK BEKERJA');
    } else if (val > 5 && val <= 10) {
      setPendidikan('SD');
      setPekerjaan('PELAJAR/MAHASISWA');
    } else if (val > 10 && val <= 15) {
      setPendidikan('SMP');
      setPekerjaan('PELAJAR/MAHASISWA');
    } else if (val > 15 && val <= 18) {
      setPendidikan('SMA');
      setPekerjaan('PELAJAR/MAHASISWA');
    } else {
      setPendidikan('SMA');
      setPekerjaan('PEGAWAI SWASTA');
    }
    setTeethStatus(generateTeethForAge(val));
  };

  const handleToothChange = (toothNum: string, newStatus: string) => {
    setTeethStatus(prev => ({ ...prev, [toothNum]: newStatus }));
  };

  const handleReferralChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const dest = e.target.value as RespondentData['tindakLanjut']['dirujukKe'];
    setDirujukKe(dest);
    setPerluDirujuk(dest !== 'tidak_dirujuk');
  };

  // Overall Completion Progress calculation
  const progressPercent = React.useMemo(() => {
    let score = 0;
    // Step 1: Consent approved
    if (consent?.approved) score += 20;
    // Step 2: Demographics filled
    if (nama.trim() && umur > 0) score += 20;
    // Step 3: Teeth states filled/validated
    if (Object.keys(teethStatus).length > 0) score += 20;
    // Step 4: OHI-S scored
    const ohisFilled = Object.values(ohisDebris).some(v => v !== undefined);
    if (ohisFilled) score += 20;
    // Step 5: Diagnosis/Treatments
    if (diagnosis.trim() || tindakan.trim() || edukasi.trim()) score += 20;

    return score;
  }, [consent, nama, umur, teethStatus, ohisDebris, diagnosis, tindakan, edukasi]);

  const applyPreset = (preset: 'sehat_anak' | 'sehat_dewasa' | 'karies_anak' | 'karies_dewasa') => {
    // Standard clinical presets
    if (preset === 'sehat_anak') {
      setUmur(8);
      setPendidikan('SD');
      setPekerjaan('PELAJAR/MAHASISWA');
      setTeethStatus(generateTeethForAge(8));
      setGusiBerdarah(false);
      setLesiMukosaOral(false);
      setPerluPerawatanSegera(false);
      setPerluPerawatanTidakSegera(false);
      setPerluDirujuk(false);
      setDirujukKe('tidak_dirujuk');
    } else if (preset === 'sehat_dewasa') {
      setUmur(28);
      setPendidikan('S1/D4');
      setPekerjaan('PEGAWAI SWASTA');
      setTeethStatus(generateTeethForAge(28));
      setGusiBerdarah(false);
      setLesiMukosaOral(false);
      setPerluPerawatanSegera(false);
      setPerluPerawatanTidakSegera(false);
      setPerluDirujuk(false);
      setDirujukKe('tidak_dirujuk');
    } else if (preset === 'karies_anak') {
      setUmur(7);
      setPendidikan('SD');
      setPekerjaan('PELAJAR/MAHASISWA');
      const child = generateTeethForAge(7);
      child['51'] = 'B';
      child['52'] = 'B';
      child['55'] = 'E';
      setTeethStatus(child);
      setGusiBerdarah(true);
      setPerluPerawatanSegera(true);
      setPerluDirujuk(true);
      setDirujukKe('puskesmas');
    } else if (preset === 'karies_dewasa') {
      setUmur(35);
      setPendidikan('SMA');
      setPekerjaan('WIRASWASTA/WIRAUSAHA');
      const adult = generateTeethForAge(35);
      adult['16'] = '1';
      adult['26'] = '1';
      adult['37'] = '4';
      setTeethStatus(adult);
      setGusiBerdarah(true);
      setPerluPerawatanSegera(true);
      setPerluDirujuk(true);
      setDirujukKe('rsgm_rskgm');
    }
  };

  const handleConsentApproved = (consentData: any) => {
    setConsent(consentData);
    setWizardStep(2); // Auto jump to Step 2
  };

  const resetForm = async () => {
    setNama(`Responden #${nextRespondentNumber}`);
    setUmur(8);
    setJenisKelamin('Laki-laki');
    setPendidikan('SD');
    setPekerjaan('PELAJAR/MAHASISWA');
    setTeethStatus(generateTeethForAge(8));
    setGusiBerdarah(false);
    setLesiMukosaOral(false);
    setPerluPerawatanSegera(false);
    setPerluPerawatanTidakSegera(false);
    setPerluDirujuk(false);
    setDirujukKe('tidak_dirujuk');
    setOhisDebris({ tooth16: 0, tooth11: 0, tooth26: 0, tooth36: 0, tooth31: 0, tooth46: 0 });
    setOhisCalculus({ tooth16: 0, tooth11: 0, tooth26: 0, tooth36: 0, tooth31: 0, tooth46: 0 });
    setConsent(null);
    setDiagnosis('');
    setTindakan('');
    setEdukasi('');
    setWizardStep(1);
    setSuccess(false);

    // Clear saved drafts
    localStorage.removeItem('dentasync_form_draft');
    try {
      const docId = auth.currentUser?.email ? auth.currentUser.email.replace(/[^a-zA-Z0-9]/g, '_') : 'anonim_draft';
      const draftRef = doc(db, 'drafts', docId);
      await deleteDoc(draftRef);
    } catch (e) {
      console.warn("Draft deletion skipped", e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent?.approved) {
      alert("Informed Consent harus disetujui terlebih dahulu di Step 1.");
      setWizardStep(1);
      return;
    }
    if (!nama.trim()) {
      alert("Harap isi nama responden di Step 2.");
      setWizardStep(2);
      return;
    }

    setSaving(true);
    try {
      const respondentPayload: Omit<RespondentData, 'id' | 'createdAt' | 'createdBy'> = {
        nama: nama.trim(),
        tanggalInput: new Date().toISOString().split('T')[0],
        jenisKelamin,
        umur,
        kelompokUmur: getAgeGroupValue(umur),
        pendidikan,
        pekerjaan,
        gigiSulung,
        gigiTetap,
        teethStatus,
        deft,
        dmft,
        mukosa: {
          gusiBerdarah,
          lesiMukosaOral,
        },
        tindakLanjut: {
          perluPerawatanSegera,
          perluPerawatanTidakSegera,
          perluDirujuk,
          dirujukKe,
        },
        ohis: {
          debris: {
            tooth16: ohisDebris.tooth16,
            tooth11: ohisDebris.tooth11,
            tooth26: ohisDebris.tooth26,
            tooth36: ohisDebris.tooth36,
            tooth31: ohisDebris.tooth31,
            tooth46: ohisDebris.tooth46,
          },
          calculus: {
            tooth16: ohisCalculus.tooth16,
            tooth11: ohisCalculus.tooth11,
            tooth26: ohisCalculus.tooth26,
            tooth36: ohisCalculus.tooth36,
            tooth31: ohisCalculus.tooth31,
            tooth46: ohisCalculus.tooth46,
          },
          dis: ohisCalculations.dis,
          cis: ohisCalculations.cis,
          ohisScore: ohisCalculations.ohisScore,
          kategori: ohisCalculations.kategori
        },
        consent: {
          approved: consent.approved,
          approvedName: consent.approvedName,
          relationship: consent.relationship,
          examinerName: consent.examinerName,
          timestamp: consent.timestamp,
          signatureBase64: consent.signatureBase64
        },
        diagnosis: diagnosis.trim() || 'Karies terhenti / kavitasi minimal.',
        tindakan: tindakan.trim() || (perluPerawatanSegera ? 'Rencana penumpatan fusi karies.' : 'Dental prophylaxis / scaling.'),
        edukasi: edukasi.trim() || 'Edukasi teknik sikat gigi 2x sehari dan pembatasan makanan kariogenik.'
      };

      await onSaveRespondent(respondentPayload);
      setSuccess(true);
      
      // Clear drafts on successful save
      localStorage.removeItem('dentasync_form_draft');
      const docId = auth.currentUser?.email ? auth.currentUser.email.replace(/[^a-zA-Z0-9]/g, '_') : 'anonim_draft';
      try {
        await deleteDoc(doc(db, 'drafts', docId));
      } catch (e) {}

      setTimeout(() => {
        setSuccess(false);
        resetForm();
      }, 2500);

    } catch (err) {
      console.error("Gagal menyimpan:", err);
      alert("Gagal mengunggah rekam medis ke Cloud Firestore.");
    } finally {
      setSaving(false);
    }
  };

  const getSavingIndicatorBadge = () => {
    if (savingStatus === 'saving') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-900/50 text-[10px] font-black uppercase rounded-full">
          <RefreshCw className="w-3 h-3 animate-spin" />
          <span>Menyimpan...</span>
        </span>
      );
    }
    if (savingStatus === 'saved_local') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-pink-400 border border-rose-100 dark:border-rose-900/50 text-[10px] font-black uppercase rounded-full">
          <Check className="w-3 h-3" />
          <span>Tersimpan</span>
        </span>
      );
    }
    if (savingStatus === 'offline') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 text-[10px] font-black uppercase rounded-full">
          <WifiOff className="w-3 h-3" />
          <span>Offline (Lokal)</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 text-[10px] font-black uppercase rounded-full">
        <Wifi className="w-3 h-3" />
        <span>Sinkron ke Cloud</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 p-1 animate-fadeIn" id="dental-form-wizard">
      
      {/* 1. Header with Glassmorphism and Realtime Indicators */}
      <div className="glass-panel rounded-2xl p-4.5 border border-white/20 dark:border-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-sm font-black text-rose-950 dark:text-pink-300 uppercase tracking-widest flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-rose-600 dark:text-pink-400 animate-pulse" />
            Pemeriksaan Kesehatan Gigi &amp; Mulut
          </h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5">Formulir pemeriksaan rekam kesehatan gigi pasien</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          {getSavingIndicatorBadge()}
        </div>
      </div>

      {/* 2. Wizard Progress Indicator Bar */}
      <div className="space-y-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
        
        {/* Progress labels */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Penyelesaian Rekam Medis</span>
          <span className="text-xs font-black text-rose-700 dark:text-pink-400 font-mono bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-100/30">
            {progressPercent}% Selesai
          </span>
        </div>

        {/* Real progress track bar */}
        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-rose-600 dark:bg-rose-500 rounded-full transition-all duration-500 ease-out shadow-xs" 
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Wizard Multi-step Nodes */}
        <div className="grid grid-cols-5 gap-1 pt-1">
          {[
            { step: 1, label: 'Informed Consent' },
            { step: 2, label: 'Identitas' },
            { step: 3, label: 'Odontogram' },
            { step: 4, label: 'OHI-S' },
            { step: 5, label: 'Klinis & Simpan' }
          ].map((item) => {
            const isActive = wizardStep === item.step;
            const isCompleted = wizardStep > item.step || (item.step === 1 && consent?.approved);
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  // Prevent skipping past consent unless approved
                  if (item.step > 1 && !consent?.approved) {
                    alert("Harap lengkapi dan setujui Informed Consent terlebih dahulu.");
                    return;
                  }
                  setWizardStep(item.step);
                }}
                className={`text-center py-2 px-1 rounded-xl transition duration-150 cursor-pointer ${
                  isActive 
                    ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-pink-300 font-black border border-rose-200/55' 
                    : isCompleted 
                      ? 'text-emerald-700 dark:text-emerald-400 font-bold hover:bg-slate-50 dark:hover:bg-slate-800/40' 
                      : 'text-slate-400 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="text-[10px] sm:text-xs">{item.step}. {item.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Wizard View Switcher */}
      <div id="wizard-form-views">
        
        {/* STEP 1: INFORMED CONSENT */}
        {wizardStep === 1 && (
          <div className="space-y-4">
            <InformedConsent 
              initialData={consent || undefined}
              examinerDefault={auth.currentUser?.displayName || 'Terapis Gigi'}
              respondentNameDefault={nama}
              onConsentSave={handleConsentApproved}
            />
          </div>
        )}

        {/* STEP 2: IDENTITAS & DEMOGRAFIS */}
        {wizardStep === 2 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs max-w-3xl mx-auto space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Smile className="w-5 h-5 text-rose-600 dark:text-pink-400" />
              <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider font-display">Identitas &amp; Demografis Responden</h3>
            </div>

            {/* Quick Presets inside Step 2 */}
            <div className="bg-slate-50 dark:bg-slate-850 p-4 rounded-xl border border-slate-100 dark:border-slate-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black text-rose-900 dark:text-pink-400 uppercase block">Presets Klinik</span>
                <span className="text-[11px] text-slate-400 font-bold">Autofill parameter demografis cepat</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => applyPreset('sehat_anak')} className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-pink-300 text-[10px] font-black rounded-xl transition cursor-pointer hover:bg-rose-100/50">Anak Sehat (8 Th)</button>
                <button type="button" onClick={() => applyPreset('karies_anak')} className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-pink-300 text-[10px] font-black rounded-xl transition cursor-pointer hover:bg-rose-100/50">Anak Karies (7 Th)</button>
                <button type="button" onClick={() => applyPreset('sehat_dewasa')} className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-black rounded-xl transition cursor-pointer hover:bg-emerald-100/50">Dewasa Sehat (28 Th)</button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Nama Lengkap Responden</label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-805 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                  placeholder="Ketik nama responden..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Umur (Tahun)</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={umur || ''}
                    onChange={(e) => handleAgeChange(parseInt(e.target.value) || 0)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-805 dark:text-slate-100 font-bold font-mono focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Jenis Kelamin</label>
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-805 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Pendidikan Terakhir / Wali</label>
                <select
                  value={pendidikan}
                  onChange={(e) => setPendidikan(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-805 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="Tidak Sekolah">Tidak / Belum Sekolah</option>
                  <option value="SD">SD / Sederajat</option>
                  <option value="SMP">SMP / Sederajat</option>
                  <option value="SMA">SMA / Sederajat</option>
                  <option value="Diploma">Diploma (D1/D2/D3)</option>
                  <option value="S1/D4">Sarjana / D4 (S1/D4)</option>
                  <option value="S2">Magister (S2)</option>
                  <option value="S3">Doktor (S3)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest">Pekerjaan / Wali</label>
                <select
                  value={pekerjaan}
                  onChange={(e) => setPekerjaan(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-805 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                >
                  <option value="TIDAK BEKERJA">Tidak Bekerja / Balita</option>
                  <option value="PELAJAR/MAHASISWA">Pelajar / Mahasiswa</option>
                  <option value="PEGAWAI SWASTA">Pegawai Swasta</option>
                  <option value="WIRASWASTA/WIRAUSAHA">Wiraswasta / Wirausaha</option>
                  <option value="PENGURUS/IBU RUMAH TANGGA">Ibu Rumah Tangga (IRT)</option>
                  <option value="ASN/PNS/PPPK">ASN / PNS / PPPK</option>
                  <option value="TNI/POLRI">TNI / POLRI</option>
                  <option value="PEGAWAI BUMN">Pegawai BUMN</option>
                  <option value="ASISTEN RUMAH TANGGA">Asisten Rumah Tangga</option>
                </select>
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setWizardStep(3)}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-xs transition duration-150 cursor-pointer"
              >
                <span>Lanjutkan ke Odontogram</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: ODONTOGRAM & CARIES INDICES */}
        {wizardStep === 3 && (
          <div className="space-y-6">
            
            {/* Visual Odontogram */}
            <Odontogram teethStatus={teethStatus} onChange={handleToothChange} />

            {/* Indices live counters */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Primary deciduous teeth */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black text-emerald-800 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 font-display">
                    <Activity className="w-4.5 h-4.5" />
                    Indeks Keparahan Gigi Sulung
                  </h4>
                  <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-black font-mono px-3 py-1 rounded-xl border border-emerald-100/50">
                    def-t: {deft}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between">
                    <span>Gigi Berlubang (d)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiSulung.karies}</span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between">
                    <span>Dicabut Karies (e)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiSulung.dicabutKaries}</span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between col-span-2">
                    <span>Tumpatan Tanpa Karies (f)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiSulung.tumpatanTanpaKaries}</span>
                  </div>
                </div>
              </div>

              {/* Permanent teeth */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black text-rose-800 dark:text-pink-400 uppercase tracking-wider flex items-center gap-1.5 font-display">
                    <ShieldAlert className="w-4.5 h-4.5" />
                    Indeks Keparahan Gigi Tetap
                  </h4>
                  <span className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-pink-400 text-xs font-black font-mono px-3 py-1 rounded-xl border border-rose-100/50">
                    DMF-T: {dmft}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between">
                    <span>Gigi Berlubang (D)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiTetap.karies}</span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between">
                    <span>Dicabut Karies (M)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiTetap.dicabutKaries}</span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl flex justify-between col-span-2">
                    <span>Tumpatan Tanpa Karies (F)</span>
                    <span className="font-mono text-rose-950 dark:text-pink-300">{gigiTetap.tumpatanTanpaKaries}</span>
                  </div>
                </div>
              </div>

            </div>

             <div className="pt-4 flex justify-between gap-3">
              <button
                type="button"
                onClick={() => setWizardStep(2)}
                className="flex items-center gap-1.5 px-4.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => setWizardStep(4)}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-xs transition duration-150 cursor-pointer"
              >
                <span>Lanjutkan ke OHI-S</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        )}

        {/* STEP 4: HIGIENE ORAL (OHI-S AUTOMATIC CALCULATION) */}
        {wizardStep === 4 && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs max-w-4xl mx-auto space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Activity className="w-5 h-5 text-rose-600 dark:text-pink-400" />
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider font-display">Pemeriksaan Kebersihan Gigi &amp; Mulut (OHI-S)</h3>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">Masukkan skor Debris (DI-S) &amp; Calculus (CI-S) pada 6 gigi indeks standar WHO</p>
              </div>
            </div>

            {/* Score Guidelines explanation */}
            <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/50 text-[11px] text-slate-500 font-medium grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="font-extrabold text-rose-900 dark:text-pink-400 block uppercase mb-1">Pedoman Skor Debris (DI-S)</span>
                <span>0 = Tidak ada debris/pewarnaan. 1 = Debris menutupi max 1/3 permukaan gigi. 2 = Debris menutupi 1/3 s/d 2/3 permukaan. 3 = Debris menutupi &gt; 2/3 permukaan gigi.</span>
              </div>
              <div>
                <span className="font-extrabold text-rose-900 dark:text-pink-400 block uppercase mb-1">Pedoman Skor Calculus (CI-S)</span>
                <span>0 = Tidak ada karang gigi. 1 = Karang supragingival max 1/3 permukaan. 2 = Karang supragingival 1/3 s/d 2/3 permukaan. 3 = Karang supragingival &gt; 2/3 permukaan.</span>
              </div>
            </div>

            {/* Grid Scoring Input */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-bold text-slate-700 dark:text-slate-300">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5">Gigi Indeks</th>
                    <th className="py-2.5 text-center">Skor Debris (DI-S)</th>
                    <th className="py-2.5 text-center">Skor Calculus (CI-S)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {OHIS_TEETH.map((tooth) => (
                    <tr key={tooth.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                      <td className="py-3.5 font-bold text-slate-800 dark:text-slate-100">{tooth.label}</td>
                      <td className="py-3.5 text-center">
                        <div className="inline-flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700">
                          {[0, 1, 2, 3, -1].map((scoreVal) => (
                            <button
                              key={scoreVal}
                              type="button"
                              onClick={() => setOhisDebris(prev => ({ ...prev, [tooth.key]: scoreVal }))}
                              className={`px-2.5 py-1 text-[10px] font-black rounded-lg transition cursor-pointer select-none ${
                                ohisDebris[tooth.key] === scoreVal 
                                  ? 'bg-rose-600 text-white shadow-xs' 
                                  : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {scoreVal === -1 ? 'X' : scoreVal}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 text-center">
                        <div className="inline-flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700">
                          {[0, 1, 2, 3, -1].map((scoreVal) => (
                            <button
                              key={scoreVal}
                              type="button"
                              onClick={() => setOhisCalculus(prev => ({ ...prev, [tooth.key]: scoreVal }))}
                              className={`px-2.5 py-1 text-[10px] font-black rounded-lg transition cursor-pointer select-none ${
                                ohisCalculus[tooth.key] === scoreVal 
                                  ? 'bg-rose-600 text-white shadow-xs' 
                                  : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              {scoreVal === -1 ? 'X' : scoreVal}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* OHI-S Calculated Results Display Banner */}
            <div className="bg-rose-50/40 dark:bg-slate-850/40 border border-rose-100/50 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Debris Index (DI-S)</span>
                <span className="text-xl font-black text-slate-800 dark:text-white font-mono">{ohisCalculations.dis.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Calculus Index (CI-S)</span>
                <span className="text-xl font-black text-slate-800 dark:text-white font-mono">{ohisCalculations.cis.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Total Nilai OHI-S</span>
                <span className="text-2xl font-black text-rose-600 dark:text-pink-400 font-mono">{ohisCalculations.ohisScore.toFixed(2)}</span>
              </div>
              <div className="text-right sm:text-left">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Kategori Kebersihan</span>
                <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-black uppercase border ${
                  ohisCalculations.kategori === 'Baik' 
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-100/50' 
                    : ohisCalculations.kategori === 'Sedang'
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-100/50'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-100/50'
                }`}>
                  {ohisCalculations.kategori}
                </span>
              </div>
            </div>

            <div className="pt-4 flex justify-between gap-3">
              <button
                type="button"
                onClick={() => setWizardStep(3)}
                className="flex items-center gap-1.5 px-4.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() => setWizardStep(5)}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-xs transition duration-150 cursor-pointer"
              >
                <span>Lanjutkan ke Tahap Klinis</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        )}

        {/* STEP 5: MUKOSA, RTL, DIAGNOSIS, & SUBMIT */}
        {wizardStep === 5 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            
            {/* Left Col (span 1) - Clinical diagnostics inputs */}
            <div className="lg:col-span-1 space-y-6">
              
              {/* Diagnosis, Tindakan, Edukasi */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <HeartPulse className="w-4.5 h-4.5 text-rose-500" />
                  Pemeriksaan Klinis
                </h3>

                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Diagnosis Klinis Gigi</label>
                    <textarea
                      rows={2}
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="Contoh: Karies dentin meluas, gingivitis marginal..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Rencana Tindakan Medis</label>
                    <textarea
                      rows={2}
                      value={tindakan}
                      onChange={(e) => setTindakan(e.target.value)}
                      placeholder="Contoh: Penumpatan resin komposit gigi 36, scaling..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>
              </div>

              {/* Mukosa & RTL checklists */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider pb-3 border-b border-slate-100 dark:border-slate-800 font-display">
                  Status Gusi &amp; Rujukan
                </h3>

                <div className="space-y-2.5">
                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200/55 dark:border-slate-800 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={gusiBerdarah}
                      onChange={e => setGusiBerdarah(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600 border-slate-300 cursor-pointer focus:ring-rose-500"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Gusi Berdarah (BOP)</span>
                  </label>

                  <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200/55 dark:border-slate-800 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lesiMukosaOral}
                      onChange={e => setLesiMukosaOral(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600 border-slate-300 cursor-pointer focus:ring-rose-500"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Lesi Mukosa Oral</span>
                  </label>

                  <div className="border-t border-slate-100 dark:border-slate-800/60 pt-3.5 space-y-2.5">
                    <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-850 border border-slate-200/55 dark:border-slate-800 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={perluDirujuk}
                        onChange={e => {
                          setPerluDirujuk(e.target.checked);
                          if (!e.target.checked) setDirujukKe('tidak_dirujuk');
                        }}
                        className="w-4 h-4 rounded text-rose-600 border-slate-300 cursor-pointer focus:ring-rose-500"
                      />
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Memerlukan Rujukan Klinis</span>
                    </label>

                    {perluDirujuk && (
                      <div className="pl-2 animate-fadeIn space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Tempat Rujukan</label>
                        <select
                          value={dirujukKe}
                          onChange={handleReferralChange}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:outline-none cursor-pointer"
                        >
                          <option value="puskesmas">Puskesmas</option>
                          <option value="rs_umum">Rumah Sakit Umum (RSUD)</option>
                          <option value="rsgm_rskgm">RS Gigi &amp; Mulut (RSGM)</option>
                          <option value="klinik_pratama">Klinik Pratama</option>
                          <option value="klinik_utama">Klinik Utama</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Right Cols (span 2) - Clinical Review & Save confirmation */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Comprehensive Summary checklist */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5.5 shadow-xs space-y-4">
                <h3 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider pb-3 border-b border-slate-100 dark:border-slate-800">
                  Ringkasan Resume Pemeriksaan Kesehatan
                </h3>

                {/* Summary boxes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl space-y-1 border border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">Responden</span>
                    <span>{nama} ({umur} Th) - {jenisKelamin}</span>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl space-y-1 border border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">DMF-T / def-t</span>
                    <span>Gigi Tetap: <strong className="text-rose-600 dark:text-pink-400 font-black">{dmft}</strong> | Gigi Sulung: <strong className="text-emerald-600 font-black">{deft}</strong></span>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl space-y-1 border border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">Nilai OHI-S</span>
                    <span>{ohisCalculations.ohisScore.toFixed(2)} - Kategori <strong className="text-rose-600 dark:text-pink-400 font-black">{ohisCalculations.kategori}</strong></span>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-xl space-y-1 border border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">Informed Consent</span>
                    <span className="text-emerald-600 flex items-center gap-1.5 uppercase text-[10px] font-black">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Clear &amp; Approved
                    </span>
                  </div>
                </div>

                {/* Custom medical tooth illustration */}
                <div className="bg-slate-50 dark:bg-slate-850/50 rounded-xl p-4 flex items-center gap-4 border border-slate-100 dark:border-slate-800">
                  <div className="w-12 h-12 text-rose-600 bg-white dark:bg-slate-900 border border-slate-200/50 rounded-xl flex items-center justify-center shrink-0">
                    <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2C8.5 2 6 4.5 6 8c0 3 1.5 5.5 3 7.5S11.5 20 12 22c.5-2 1.5-4.5 3-6.5s3-4.5 3-7.5c0-3.5-2.5-6-6-6z" />
                      <path d="M12 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase">Rekam Medis Terstandar Digital</h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Seluruh parameter epidemiologi gigi DentaSync Pro tersimpan real-time di Cloud Firestore dengan sinkronisasi instan.</p>
                  </div>
                </div>
              </div>

              {/* Controls bar */}
              <div className="p-5 bg-rose-50/40 dark:bg-slate-900 border border-rose-100/30 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-left space-y-1 self-start sm:self-auto">
                  <h4 className="text-xs font-black text-rose-950 dark:text-pink-400 uppercase tracking-wider">Simpan Rekam Medis</h4>
                  <p className="text-[10px] text-slate-400 font-semibold">Pastikan data rekam klinis telah dievaluasi dengan benar.</p>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setWizardStep(4)}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>OHI-S</span>
                  </button>

                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4.5 py-2.5 bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={saving}
                    className="flex-2 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white text-xs font-black rounded-xl shadow-md shadow-rose-600/15 cursor-pointer uppercase tracking-wider transition hover:scale-103"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Survei'}</span>
                  </button>
                </div>
              </div>

              {success && (
                <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-xl text-xs font-black shadow-xs text-center uppercase tracking-widest animate-pulse" id="form-success-alert">
                  ✓ Rekam Medis Berhasil Diunggah ke Cloud Firestore!
                </div>
              )}

            </div>

          </div>
        )}

      </div>

      {/* Floating Microphone Assistant Button (Hands-Free) */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 no-print">
        {/* Active Transcript / Feedback Popover */}
        {voiceActive && (
          <div className="bg-slate-900/90 text-white text-xs font-bold px-3.5 py-2 rounded-2xl shadow-xl backdrop-blur-md border border-rose-500/30 max-w-xs animate-fadeIn flex items-center gap-2">
            <span className="flex h-2 w-2 relative shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
            </span>
            <span className="truncate text-[11px] text-rose-200">
              {transcript ? `"${transcript}"` : voiceLog[0] || 'Mendengarkan perintah suara...'}
            </span>
          </div>
        )}

        {/* Mic Toggle Floating Button */}
        <button
          type="button"
          onClick={() => {
            const nextState = !voiceActive;
            setVoiceActive(nextState);
            if (nextState) {
              speakFeedback("Asisten suara diaktifkan.");
            } else {
              speakFeedback("Asisten suara dinonaktifkan.");
            }
          }}
          className={`p-3.5 rounded-full shadow-lg transition-all duration-300 flex items-center justify-center cursor-pointer border ${
            voiceActive 
              ? 'bg-rose-600 text-white border-rose-400 ring-4 ring-rose-500/30 scale-105 animate-pulse' 
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-500 hover:text-rose-600'
          }`}
          title={voiceActive ? 'Matikan Asisten Suara' : 'Aktifkan Asisten Suara Hands-free'}
        >
          {voiceActive ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>
      </div>

    </div>
  );
}
