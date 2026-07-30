import React, { useRef, useState, useEffect } from 'react';
import { FileSignature, Trash2, CheckCircle2, ShieldAlert, Printer, Download, ArrowRight, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';

interface InformedConsentProps {
  initialData?: {
    approved: boolean;
    approvedName: string;
    relationship: string;
    examinerName: string;
    timestamp: string;
    signatureBase64: string;
  };
  examinerDefault: string;
  respondentNameDefault: string;
  onConsentSave: (consentData: {
    approved: boolean;
    approvedName: string;
    relationship: string;
    examinerName: string;
    timestamp: string;
    signatureBase64: string;
  }) => void;
  isReadOnly?: boolean;
}

export default function InformedConsent({
  initialData,
  examinerDefault,
  respondentNameDefault,
  onConsentSave,
  isReadOnly = false
}: InformedConsentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [approved, setApproved] = useState(initialData?.approved || false);
  const [approvedName, setApprovedName] = useState(initialData?.approvedName || respondentNameDefault || '');
  const [relationship, setRelationship] = useState(initialData?.relationship || 'Diri Sendiri');
  const [examinerName, setExaminerName] = useState(initialData?.examinerName || examinerDefault || '');
  const [timestamp, setTimestamp] = useState(initialData?.timestamp || new Date().toLocaleString('id-ID'));
  const [signatureSaved, setSignatureSaved] = useState(!!initialData?.signatureBase64);
  const [signatureImg, setSignatureImg] = useState(initialData?.signatureBase64 || '');
  const [canvasHasDrawing, setCanvasHasDrawing] = useState(false);

  // Default to examiner default if prop changes and value is empty
  useEffect(() => {
    if (!initialData) {
      if (examinerDefault && !examinerName) setExaminerName(examinerDefault);
      if (respondentNameDefault && (!approvedName || approvedName.startsWith('Responden #'))) {
        setApprovedName(respondentNameDefault);
      }
    }
  }, [examinerDefault, respondentNameDefault, initialData]);

  // Handle canvas drawing setup
  useEffect(() => {
    if (isReadOnly || initialData?.signatureBase64) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // High DPI Canvas Scaling
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    ctx.strokeStyle = '#e11d48'; // rose-600
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [isReadOnly, initialData]);

  // Pointer event handlers for drawing on Canvas (mouse + touch unified)
  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReadOnly || signatureSaved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setCanvasHasDrawing(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || isReadOnly || signatureSaved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.releasePointerCapture(e.pointerId);
    }
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureSaved(false);
    setSignatureImg('');
    setCanvasHasDrawing(false);
  };

  const saveSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !canvasHasDrawing) return;

    const dataUrl = canvas.toDataURL('image/png');
    setSignatureImg(dataUrl);
    setSignatureSaved(true);
  };

  const handleApplyConsent = () => {
    // Non-blocking optional consent submission
    onConsentSave({
      approved: approved,
      approvedName: approvedName.trim() || respondentNameDefault || 'Belum Diisi',
      relationship,
      examinerName: examinerName.trim() || 'Terapis Gigi',
      timestamp: initialData?.timestamp || new Date().toLocaleString('id-ID'),
      signatureBase64: signatureImg
    });
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    
    // Brand header
    doc.setFillColor(37, 99, 235); // Blue 600
    doc.rect(0, 0, 210, 35, 'F');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('DENTASYNC PRO - LEMBAR PERSETUJUAN TINDAKAN', 14, 15);
    doc.setFontSize(9);
    doc.setFont('Helvetica', 'normal');
    doc.text('Dokumen Rekam Medis & Persetujuan Survei Kesehatan Gigi & Mulut Lapangan', 14, 22);
    doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 27);

    // Body content
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont('Helvetica', 'bold');
    doc.text('I. PERNYATAAN INFORMED CONSENT', 14, 48);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9.5);
    const textLines = [
      'Dengan menandatangani dokumen ini, saya menyatakan telah menerima penjelasan lengkap mengenai tujuan,',
      'manfaat, risiko, serta kerahasiaan data terkait Survei Kesehatan Gigi dan Mulut ini.',
      '1. Tujuan Survei: Pengumpulan indeks keparahan dental epidemiologis (DMF-T / def-t / OHI-S).',
      '2. Manfaat: Membantu perumusan diagnosis oral, saran perawatan klinis, serta rencana rujukan faskes.',
      '3. Keamanan & Privasi: Data klinis disimpan secara terenkripsi di dalam Cloud Firestore DentaSync Pro,',
      '   dan hanya digunakan demi kepentingan rekam medis, akademis, rujukan, atau survei terstandar.',
      '4. Hak Keikutsertaan: Partisipasi bersifat sukarela, responden dapat mengundurkan diri kapan pun tanpa sanksi.'
    ];
    let yOffset = 55;
    textLines.forEach(line => {
      doc.text(line, 14, yOffset);
      yOffset += 5.5;
    });

    // Separator line
    doc.setDrawColor(226, 232, 240);
    doc.line(14, yOffset + 3, 196, yOffset + 3);
    yOffset += 10;

    // Participant detail
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('II. IDENTITAS & PERSETUJUAN PIHAK RESPONDEN', 14, yOffset);
    yOffset += 7;

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Nama Penandatangan : ${approvedName}`, 14, yOffset);
    doc.text(`Hubungan dng Responden: ${relationship}`, 14, yOffset + 6);
    doc.text(`Nama Terapis/Pemeriksa : ${examinerName}`, 14, yOffset + 12);
    doc.text(`Tanggal & Waktu Input  : ${timestamp}`, 14, yOffset + 18);
    doc.text(`Status Persetujuan     : DISETUJUI (INFORMED CONSENT CLEAR)`, 14, yOffset + 24);
    
    yOffset += 32;

    // Draw signature
    if (signatureImg) {
      try {
        doc.setFont('Helvetica', 'bold');
        doc.text('TANDA TANGAN DIGITAL', 14, yOffset);
        doc.addImage(signatureImg, 'PNG', 14, yOffset + 4, 60, 30);
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(`( ${approvedName} )`, 14, yOffset + 38);
        doc.text('Tanda Tangan Elektronik Tersertifikasi Aplikasi', 14, yOffset + 42);
      } catch (err) {
        console.error("Gagal menggambar tanda tangan ke PDF:", err);
      }
    }

    doc.save(`Informed_Consent_${approvedName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.pdf`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-xs max-w-3xl mx-auto space-y-6" id="informed-consent-box">
      
      {/* Visual Header */}
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="w-10 h-10 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-pink-400 rounded-xl flex items-center justify-center shadow-2xs">
          <FileSignature className="w-5 h-5 animate-pulse" />
        </div>
        <div>
          <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider font-display">Informed Consent Digital</h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">Lembar persetujuan tindakan medis dan keikutsertaan survei dental</p>
        </div>
      </div>

      {/* Optional Status Badge Banner */}
      {(!approved || !signatureImg) && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/40 rounded-2xl text-xs font-semibold shadow-2xs">
          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Informed Consent: Belum Ditandatangani (Dapat Diisi Belakangan)</span>
        </div>
      )}

      {/* Information Box */}
      <div className="bg-rose-50/40 dark:bg-slate-800/40 border border-rose-100/50 dark:border-slate-800 rounded-2xl p-4.5 text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
        <h4 className="font-extrabold text-rose-950 dark:text-pink-400 flex items-center gap-1.5 text-xs">
          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-pink-400 shrink-0" />
          INFORMASI &amp; HAK RESPONDEN
        </h4>
        <p className="font-semibold">
          Sebelum pemeriksaan klinis rongga mulut dimulai, kami memerlukan izin tertulis dari Anda (atau Wali/Orang Tua jika responden berusia di bawah 18 tahun). Harap perhatikan hal-hal berikut:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li><strong>Tujuan Survei:</strong> Mengidentifikasi indeks keparahan dental epidemiologi, mencakup indeks karies gigi tetap (<strong className="text-rose-700 dark:text-pink-400">DMF-T</strong>), gigi sulung (<strong className="text-rose-700 dark:text-pink-400">def-t</strong>), serta status kebersihan mulut (<strong className="text-rose-700 dark:text-pink-400">OHI-S</strong>).</li>
          <li><strong>Prosedur:</strong> Terapis Gigi akan memeriksa gigi-geligi menggunakan kaca mulut steril dan sonde, serta merekam skor debris/kalkulus gigi indeks.</li>
          <li><strong>Kerahasiaan Data:</strong> Seluruh data disimpan terenkripsi di dalam server Cloud Firestore DentaSync Pro, dijamin kerahasiaannya dan hanya diakses oleh Terapis Pemeriksa demi kepentingan klinis atau rujukan rujukan formal faskes.</li>
          <li><strong>Hak Responden:</strong> Partisipasi sepenuhnya bersifat sukarela. Anda berhak menolak pemeriksaan atau menarik diri kapan saja tanpa ada sanksi apa pun.</li>
        </ul>
      </div>

      {/* Consent Fields Form */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Nama Penandatangan (Responden/Wali)</label>
          <input
            type="text"
            disabled={isReadOnly}
            value={approvedName}
            onChange={(e) => setApprovedName(e.target.value)}
            placeholder="Ketik nama lengkap penandatangan..."
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Hubungan dengan Responden</label>
          <select
            disabled={isReadOnly}
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:border-rose-500 cursor-pointer"
          >
            <option value="Diri Sendiri">Diri Sendiri (Responden Mandiri)</option>
            <option value="Orang Tua">Orang Tua</option>
            <option value="Wali">Wali</option>
            <option value="Suami/Istri">Suami/Istri</option>
            <option value="Anak">Anak</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Nama Terapis / Pemeriksa</label>
          <input
            type="text"
            disabled={isReadOnly}
            value={examinerName}
            onChange={(e) => setExaminerName(e.target.value)}
            placeholder="Nama lengkap pemeriksa..."
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 font-bold focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="space-y-1.5 col-span-1">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Tanggal &amp; Waktu Persetujuan</label>
          <div className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-500 dark:text-slate-400 font-mono font-bold select-none">
            {timestamp}
          </div>
        </div>
      </div>

      {/* Signature Canvas Pad */}
      <div className="space-y-2">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
          Area Tanda Tangan Digital (Gunakan Mouse/Layar Sentuh)
        </label>
        
        {isReadOnly || signatureImg ? (
          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-2xl p-4 flex items-center justify-center h-40 relative overflow-hidden shadow-2xs">
            {signatureImg ? (
              <img src={signatureImg} alt="Digital Signature" className="max-h-full max-w-full object-contain filter dark:invert" referrerPolicy="no-referrer" />
            ) : (
              <span className="text-xs text-slate-400 font-bold">Tidak ada tanda tangan terlampir</span>
            )}
            <div className="absolute top-2 right-2 px-2.5 py-0.5 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-pink-400 text-[9px] font-black uppercase rounded-full border border-rose-100/50">
              {signatureImg ? 'TANDA TANGAN TERKUNCI' : 'KOSONG'}
            </div>
          </div>
        ) : (
          <div className="border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-2xl relative shadow-inner">
            <canvas
              ref={canvasRef}
              onPointerDown={startDrawing}
              onPointerMove={draw}
              onPointerUp={stopDrawing}
              onPointerCancel={stopDrawing}
              className="w-full h-40 touch-none cursor-crosshair rounded-2xl"
              style={{ display: 'block' }}
            />
            {isDrawing && (
              <div className="absolute top-2 left-2 px-2.5 py-0.5 bg-rose-600 text-white text-[9px] font-black uppercase rounded-full">
                Drawing...
              </div>
            )}
            <div className="absolute bottom-2 right-2 flex gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-200/90 hover:bg-slate-200 text-slate-700 text-[10px] font-bold rounded-xl transition cursor-pointer shadow-2xs"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Kosongkan</span>
              </button>
              <button
                type="button"
                onClick={saveSignature}
                disabled={!canvasHasDrawing}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold rounded-xl transition cursor-pointer shadow-2xs ${
                  canvasHasDrawing 
                    ? 'bg-rose-600 text-white hover:bg-rose-700' 
                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Simpan Tanda Tangan</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Checkbox agreement */}
      {!isReadOnly && (
        <label className="flex items-start gap-2.5 p-3 bg-slate-50/50 dark:bg-slate-800/20 border border-slate-200/50 dark:border-slate-800 rounded-xl cursor-pointer select-none">
          <input
            type="checkbox"
            checked={approved}
            onChange={(e) => setApproved(e.target.checked)}
            className="w-4 h-4 mt-0.5 text-rose-600 border-slate-300 dark:border-slate-700 rounded-md focus:ring-rose-500 cursor-pointer"
          />
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 leading-snug">
            Saya telah membaca dan menyetujui seluruh ketentuan informed consent. Saya memberikan wewenang penuh kepada Terapis Gigi untuk melakukan survei pemeriksaan rongga mulut secara sukarela.
          </div>
        </label>
      )}

      {/* Primary Action bar */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-3 items-center">
        <div>
          {initialData?.approved && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/20 dark:text-pink-400 text-xs font-bold rounded-xl border border-rose-100 dark:border-rose-900/40 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh PDF</span>
              </button>
            </div>
          )}
        </div>

        {!isReadOnly && (
          <button
            type="button"
            onClick={handleApplyConsent}
            className="flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-md shadow-teal-600/20 hover:scale-103 transition cursor-pointer"
          >
            <span>Lanjutkan ke Identitas</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

    </div>
  );
}
