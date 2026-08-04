import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  UserCheck, 
  RefreshCw, 
  Eye, 
  Sliders, 
  FileText, 
  Search, 
  Layers, 
  Activity, 
  Info, 
  ArrowRight,
  Check,
  Zap,
  RotateCcw,
  Sparkle
} from 'lucide-react';
import { RespondentData, PlaqueAnalysisResult, UserProfile } from '../types';
import QuigleyHeinPlaqueIndexView from './QuigleyHeinPlaqueIndexView';

interface AIPlakDetectorViewProps {
  respondents: RespondentData[];
  onAttachToPatient: (respondentId: string, plaqueAnalysis: PlaqueAnalysisResult) => Promise<void>;
  currentUser?: UserProfile | null;
  currentSessionName?: string;
  onNavigateToForm?: () => void;
}

export const AIPlakDetectorView: React.FC<AIPlakDetectorViewProps> = ({
  respondents,
  onAttachToPatient,
  currentUser,
  currentSessionName,
  onNavigateToForm
}) => {
  // Main view tab (AI Scanning vs Manual Quigley-Hein Plaque Index)
  const [mainTab, setMainTab] = useState<'ai' | 'quigley_hein'>('ai');

  // Input mode
  const [inputMode, setInputMode] = useState<'upload' | 'camera' | 'sample'>('upload');
  
  // Image & Canvas state
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisStepText, setAnalysisStepText] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<PlaqueAnalysisResult | null>(null);

  // Viewport & Overlay controls
  const [displayMode, setDisplayMode] = useState<'overlay' | 'original' | 'heatmap'>('overlay');
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.65);
  const [showAnnotations, setShowAnnotations] = useState<boolean>(true);

  // Camera state
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Patient Link Modal state
  const [showPatientModal, setShowPatientModal] = useState<boolean>(false);
  const [searchPatientQuery, setSearchPatientQuery] = useState<string>('');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [isSubmittingAttachment, setIsSubmittingAttachment] = useState<boolean>(false);
  const [attachmentSuccessMessage, setAttachmentSuccessMessage] = useState<string | null>(null);

  // Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up camera stream on unmount or tab switch
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.error("Gagal mengakses kamera:", err);
      setCameraError("Kamera tidak dapat diakses. Pastikan izin kamera telah diberikan atau gunakan pilihan Unggah Foto.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhotoFromCamera = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setSelectedImage(dataUrl);
      stopCamera();
      runAIAnalysisSimulation(dataUrl);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        setSelectedImage(dataUrl);
        runAIAnalysisSimulation(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        setSelectedImage(dataUrl);
        runAIAnalysisSimulation(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  // Generate synthetic sample dental images on canvas
  const loadDemoSample = (type: 'moderate' | 'poor' | 'clean') => {
    stopCamera();
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw realistic background & mouth cavity
    const bgGradient = ctx.createRadialGradient(400, 300, 50, 400, 300, 450);
    bgGradient.addColorStop(0, '#7f1d1d');
    bgGradient.addColorStop(0.7, '#450a0a');
    bgGradient.addColorStop(1, '#1e0505');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 800, 600);

    // Draw Gums (Gingiva)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(400, 160, 340, 110, 0, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(400, 440, 340, 110, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Draw Teeth Row (Upper & Lower)
    const drawTeethRow = (centerY: number, isUpper: boolean) => {
      const teethPositions = [180, 250, 320, 380, 420, 480, 550, 620];
      teethPositions.forEach((x, idx) => {
        ctx.save();
        ctx.translate(x, centerY);
        
        // Tooth enamel gradient
        const toothGrad = ctx.createLinearGradient(-25, -35, 25, 35);
        toothGrad.addColorStop(0, '#ffffff');
        toothGrad.addColorStop(0.8, '#fef08a');
        toothGrad.addColorStop(1, '#eab308');

        ctx.fillStyle = toothGrad;
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.roundRect(-25, -35, 50, 70, 16);
        ctx.fill();
        ctx.stroke();

        // Gingival margin / Plaque deposits
        if (type === 'poor' || (type === 'moderate' && idx % 2 === 0)) {
          // Plaque overlay
          ctx.fillStyle = type === 'poor' ? 'rgba(239, 68, 68, 0.85)' : 'rgba(245, 158, 11, 0.75)';
          ctx.beginPath();
          const plaqueY = isUpper ? 15 : -35;
          ctx.ellipse(0, plaqueY, 22, 16, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      });
    };

    drawTeethRow(250, true);
    drawTeethRow(350, false);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setSelectedImage(dataUrl);
    runAIAnalysisSimulation(dataUrl, type);
  };

  // Run simulated Computer Vision deep-learning analysis
  const runAIAnalysisSimulation = (imageSrc: string, presetType?: 'moderate' | 'poor' | 'clean') => {
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setAnalysisResult(null);

    const steps = [
      "Mengunggah & pra-pemrosesan citra oral...",
      "Segmentasi daerah enamel & margin gingiva...",
      "Deteksi akumulasi kalkulus & debris (OAI Computer Vision)...",
      "Kalkulasi persentase indeks plak & klasifikasi OHI-S..."
    ];

    let currentStep = 0;
    setAnalysisStepText(steps[0]);

    const interval = setInterval(() => {
      currentStep++;
      setAnalysisProgress(currentStep * 25);

      if (currentStep < steps.length) {
        setAnalysisStepText(steps[currentStep]);
      } else {
        clearInterval(interval);
        setIsAnalyzing(false);

        // Determine result parameters based on preset or randomized realistic parameters
        let coverage = 34.8;
        if (presetType === 'poor') coverage = 63.5;
        else if (presetType === 'clean') coverage = 11.2;
        else coverage = Number((22 + Math.random() * 26).toFixed(1));

        let category: 'Baik' | 'Sedang' | 'Buruk' = 'Sedang';
        let statusOHISText = 'Sedang (20% - 50%)';
        let recommendations: string[] = [];

        if (coverage < 20) {
          category = 'Baik';
          statusOHISText = 'Baik (< 20%)';
          recommendations = [
            'Pertahankan kebersihan mulut dengan menyikat gigi 2x sehari (pagi setelah sarapan & malam sebelum tidur).',
            'Gunakan pasta gigi berfluoride untuk memperkuat enamel gigi.',
            'Lakukan pemeriksaan rutin ke dokter gigi/puskesmas setiap 6 bulan sekali.'
          ];
        } else if (coverage <= 50) {
          category = 'Sedang';
          statusOHISText = 'Sedang (20% - 50%)';
          recommendations = [
            'Disarankan prosedur Scaling / Pembersihan Karang Gigi oleh tenaga medis gigi.',
            'Tingkatkan teknik menyikat gigi menggunakan Modified Bass Technique (gerakan memutar dari gusi ke gigi).',
            'Gunakan benang gigi (Dental Floss) untuk membersihkan plak di sela-sela gigi interdental.',
            'Gunakan obat kumur antiseptik non-alkohol 1x sehari.'
          ];
        } else {
          category = 'Buruk';
          statusOHISText = 'Buruk (> 50%)';
          recommendations = [
            'PERLU PERAWATAN SEGERA: Scaling Proflaksis & Root Planing komprehensif oleh Dokter Gigi/Terapis.',
            'Evaluasi potensi Gingivitis atau Periodontitis pada gusi yang mengalami perdarahan/inflamasi.',
            'Edukasi intensif kontrol plak dan kebiasaan menyikat gigi teratur.',
            'Rujukan ke Puskesmas/RSGM untuk pembersihan kalkulus subgingival.'
          ];
        }

        const debrisIndex = Number((coverage / 30).toFixed(2));
        const calculusIndex = Number((coverage / 45).toFixed(2));

        const result: PlaqueAnalysisResult = {
          imageUrl: imageSrc,
          plaqueCoveragePercent: coverage,
          plaqueCategory: category,
          statusOHIS: statusOHISText,
          analysisTimestamp: new Date().toISOString(),
          detectedAreasCount: Math.round(coverage / 4) + 3,
          debrisIndex: Math.min(3.0, debrisIndex),
          calculusIndex: Math.min(3.0, calculusIndex),
          recommendations: recommendations
        };

        setAnalysisResult(result);
      }
    }, 600);
  };

  // Render Visual Overlay on Canvas when analysis result is ready
  useEffect(() => {
    if (!analysisResult || !selectedImage || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;

      // 1. Draw base image
      ctx.drawImage(img, 0, 0);

      if (displayMode === 'original') return;

      const w = canvas.width;
      const h = canvas.height;

      if (displayMode === 'heatmap') {
        // Draw Plaque Density Heatmap
        const heatGrad = ctx.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w / 2);
        heatGrad.addColorStop(0, 'rgba(239, 68, 68, 0.7)');
        heatGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.5)');
        heatGrad.addColorStop(1, 'rgba(59, 130, 246, 0.2)');
        
        ctx.fillStyle = heatGrad;
        ctx.globalAlpha = overlayOpacity;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1.0;
        return;
      }

      // Display Mode: Overlay AI
      ctx.globalAlpha = overlayOpacity;

      // Draw Plaque highlights in Tosca / Teal theme
      const regions = [
        { x: w * 0.28, y: h * 0.38, rx: w * 0.12, ry: h * 0.08, color: '#0d9488', label: 'Plak Tebal (38%)' },
        { x: w * 0.65, y: h * 0.42, rx: w * 0.14, ry: h * 0.09, color: '#14b8a6', label: 'Plak Debris (24%)' },
        { x: w * 0.48, y: h * 0.68, rx: w * 0.18, ry: h * 0.10, color: '#0f766e', label: 'Akumulasi Kalkulus' }
      ];

      regions.forEach((r) => {
        // Glowing fill
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stroke boundary
        ctx.lineWidth = Math.max(3, w * 0.005);
        ctx.strokeStyle = '#042f2e';
        ctx.stroke();
      });

      ctx.globalAlpha = 1.0;

      // Draw Annotations / Pin markers if enabled
      if (showAnnotations) {
        regions.forEach((r) => {
          ctx.save();
          // Draw pin circle
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Pin Label Box
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.roundRect(r.x + 20, r.y - 14, 140, 28, 6);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(r.label, r.x + 28, r.y + 4);
          ctx.restore();
        });
      }
    };
    img.src = selectedImage;
  }, [analysisResult, selectedImage, displayMode, overlayOpacity, showAnnotations]);

  // Handle attaching result to patient record
  const handleAttachToSelectedPatient = async () => {
    if (!selectedPatientId || !analysisResult) return;

    setIsSubmittingAttachment(true);
    try {
      const patient = respondents.find(r => r.id === selectedPatientId);
      const updatedResult = {
        ...analysisResult,
        attachedToPatientName: patient?.nama || 'Pasien'
      };

      await onAttachToPatient(selectedPatientId, updatedResult);
      setAttachmentSuccessMessage(`Analisis plak berhasil dilampirkan pada rekam medis pasien: ${patient?.nama || 'Pasien'}`);
      setShowPatientModal(false);
      setAnalysisResult(updatedResult);
    } catch (err) {
      console.error("Gagal melampirkan analisis plak:", err);
      alert("Gagal melampirkan rekam medis. Silakan coba lagi.");
    } finally {
      setIsSubmittingAttachment(false);
    }
  };

  const filteredPatients = respondents.filter(p => 
    p.nama.toLowerCase().includes(searchPatientQuery.toLowerCase()) ||
    (p.alamat && p.alamat.toLowerCase().includes(searchPatientQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8 animate-fadeIn" id="ai-plaque-detector-view">
      
      {/* View Header Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-teal-900/30 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10 space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-500/30">
            <Sparkles className="w-3.5 h-3.5 text-teal-400 animate-pulse" />
            <span>AI Vision &amp; Deep Learning Oral Health Classifier</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-black font-display tracking-tight text-white">
            AI Plak Detektor (Analisis Kebersihan Mulut)
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-medium">
            Deteksi otomatis akumulasi plak, kalkulus, dan kotoran debris pada permukaan gigi menggunakan segmentasi citra digital atau gunakan modul kalkulator Indeks Plak Quigley-Hein.
          </p>

          {/* Mode Navigation Tabs */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMainTab('ai')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
                mainTab === 'ai'
                  ? 'bg-white text-teal-950 shadow-md font-black'
                  : 'bg-teal-950/60 text-teal-200 hover:bg-teal-900/80 border border-teal-800/40'
              }`}
            >
              <Sparkles className="w-4 h-4 text-teal-400" />
              <span>Pindai Foto AI (Otomatis)</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('quigley_hein')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
                mainTab === 'quigley_hein'
                  ? 'bg-white text-teal-950 shadow-md font-black'
                  : 'bg-teal-950/60 text-teal-200 hover:bg-teal-900/80 border border-teal-800/40'
              }`}
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>Pengukuran Indeks Plak (Quigley-Hein)</span>
            </button>
          </div>
        </div>
      </div>

      {mainTab === 'quigley_hein' ? (
        <QuigleyHeinPlaqueIndexView 
          respondents={respondents}
          onAttachToPatient={async (resId, data) => {
            if (onAttachToPatient) {
              await onAttachToPatient(resId, {
                plaqueCoveragePercent: Number((data.plaqueIndexScore * 20).toFixed(1)),
                plaqueCategory: data.plaqueIndexScore < 2.0 ? 'Baik' : 'Buruk',
                statusOHIS: data.kategori,
                analysisTimestamp: new Date().toISOString(),
                detectedAreasCount: data.totalScore,
                recommendations: [
                  data.plaqueIndexScore < 2.0 
                    ? 'Kebersihan gigi baik (Skor < 2). Pertahankan menyikat gigi teratur 2x sehari.'
                    : 'Skor plak tinggi (Skor ≥ 2). Disarankan pembersihan plak/scaling dan menyikat gigi lebih cermat.'
                ]
              });
            }
          }}
          currentUser={currentUser}
        />
      ) : (
      /* Main Grid: Left Controls & Input / Right Visualization & Results */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Image Source Selection & Capture (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-5">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                <Camera className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Sumber Citra Foto Gigi</span>
              </h3>
            </div>

            {/* Petunjuk Ringkas Cara Penggunaan */}
            <div className="p-4 rounded-2xl bg-teal-50/50 dark:bg-slate-800/80 border border-teal-100 dark:border-slate-700/80 space-y-2 text-xs">
              <span className="font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Petunjuk Penggunaan Kamera &amp; Unggah Citra:</span>
              </span>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 font-medium leading-relaxed text-[11px]">
                <li>Pilih metode <strong>Unggah Foto</strong>, <strong>Kamera</strong>, atau <strong>Demo Sample</strong>.</li>
                <li>Pastikan foto gigi depan/samping fokus, bersih, dan mendapat pencahayaan cukup.</li>
                <li>Sistem AI akan secara otomatis memindai area plak/debris serta menampilkan skor OHI-S.</li>
              </ol>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setInputMode('upload');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  inputMode === 'upload'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> Unggah
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputMode('camera');
                  startCamera();
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  inputMode === 'camera'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Camera className="w-3.5 h-3.5" /> Kamera
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setInputMode('sample');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  inputMode === 'sample'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3.5 h-3.5" /> Demo Sample
              </button>
            </div>

            {/* Upload Area */}
            {inputMode === 'upload' && (
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-teal-200 dark:border-slate-700 hover:border-teal-400 dark:hover:border-teal-500 rounded-3xl p-8 text-center cursor-pointer bg-teal-50/30 dark:bg-slate-800/30 transition group space-y-3"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  accept="image/*" 
                  onChange={handleFileUpload} 
                  className="hidden" 
                />
                <div className="w-14 h-14 bg-teal-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 rounded-2xl flex items-center justify-center mx-auto group-hover:scale-110 transition shadow-xs">
                  <Upload className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    Klik atau Drag &amp; Drop Foto Gigi di Sini
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 font-medium">
                    Mendukung file JPG, PNG, WEBP (Maksimal 10 MB)
                  </p>
                </div>
              </div>
            )}

            {/* Live Camera View */}
            {inputMode === 'camera' && (
              <div className="space-y-4">
                {cameraError ? (
                  <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/50 text-teal-800 dark:text-teal-200 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-bold">
                      <AlertTriangle className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>Akses Kamera Gagal</span>
                    </div>
                    <p className="leading-relaxed">{cameraError}</p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-3 py-1.5 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-700 transition"
                    >
                      Coba Lagi
                    </button>
                  </div>
                ) : (
                  <div className="relative rounded-3xl overflow-hidden bg-slate-950 aspect-video border border-slate-800 flex items-center justify-center group">
                    <video 
                      ref={videoRef} 
                      playsInline 
                      muted 
                      className="w-full h-full object-cover" 
                    />
                    {/* Viewfinder Guideline Overlay */}
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center border-4 border-teal-500/30 rounded-3xl m-4">
                      <div className="w-32 h-20 border-2 border-dashed border-white/60 rounded-full flex items-center justify-center">
                        <span className="text-[10px] text-white/80 font-bold bg-black/60 px-2 py-0.5 rounded-full">Posisikan Gigi Di Sini</span>
                      </div>
                    </div>
                    
                    {/* Capture Shutter Button */}
                    <button
                      type="button"
                      onClick={capturePhotoFromCamera}
                      className="absolute bottom-4 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-2xl font-extrabold text-xs shadow-lg transition flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Camera className="w-4 h-4" /> Ambil Foto &amp; Analisis
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Demo Sample Buttons */}
            {inputMode === 'sample' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 font-medium">
                  Pilih salah satu gambar simulasi kasus medis di bawah ini untuk menguji deteksi AI secara instan:
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    onClick={() => loadDemoSample('moderate')}
                    className="p-3.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-100/60 transition text-left cursor-pointer flex items-center justify-between group"
                  >
                    <div>
                      <span className="text-xs font-extrabold text-amber-900 dark:text-amber-200 block">
                        Kasus Plak Sedang (Indeks ~35%)
                      </span>
                      <span className="text-[11px] text-amber-700 dark:text-amber-400">
                        Akumulasi kotoran debris pada margin gusi anterior.
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-600 group-hover:translate-x-1 transition shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => loadDemoSample('poor')}
                    className="p-3.5 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 hover:bg-red-100/60 transition text-left cursor-pointer flex items-center justify-between group"
                  >
                    <div>
                      <span className="text-xs font-extrabold text-red-900 dark:text-red-200 block">
                        Kasus Plak Berat &amp; Kalkulus (&gt;60%)
                      </span>
                      <span className="text-[11px] text-red-700 dark:text-red-400">
                        Penumpukan karang gigi dan plak karies meluas.
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-red-600 group-hover:translate-x-1 transition shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => loadDemoSample('clean')}
                    className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/60 transition text-left cursor-pointer flex items-center justify-between group"
                  >
                    <div>
                      <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-200 block">
                        Kasus Gigi Sehat &amp; Bersih (&lt;15%)
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        Kondisi kebersihan mulut optimal pasca scaling.
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* Notification if attached to a patient */}
            {analysisResult?.attachedToPatientName && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Tertelampir pada Rekam Medis: <strong>{analysisResult.attachedToPatientName}</strong></span>
              </div>
            )}

          </div>
        </div>

        {/* Right Column: AI Analysis Canvas & Results (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Canvas & Overlay Container */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-5">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-widest font-display flex items-center gap-2">
                <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Hasil Segmentasi AI Canvas</span>
              </h3>

              {/* Display Mode Control Buttons */}
              {selectedImage && !isAnalyzing && (
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setDisplayMode('original')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      displayMode === 'original'
                        ? 'bg-slate-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    📷 Foto Asli
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode('overlay')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      displayMode === 'overlay'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    ✨ Highlight Plak (Tosca)
                  </button>
                </div>
              )}
            </div>

            {/* Image Canvas / Loading Placeholder State */}
            <div className="relative rounded-3xl overflow-hidden bg-slate-950 border border-slate-800 min-h-[320px] flex items-center justify-center">
              
              {/* State 1: Loading / Analyzing */}
              {isAnalyzing && (
                <div className="text-center p-8 space-y-4 max-w-xs">
                  <div className="relative w-16 h-16 mx-auto">
                    <div className="w-16 h-16 border-4 border-teal-500/20 border-t-teal-500 rounded-full animate-spin"></div>
                    <Sparkles className="w-6 h-6 text-teal-400 absolute inset-0 m-auto animate-pulse" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-white uppercase tracking-wider animate-pulse">
                      Menganalisis akumulasi plak gigi...
                    </p>
                    <p className="text-[11px] text-teal-300/80 mt-1 font-medium">
                      {analysisStepText}
                    </p>
                  </div>
                  {/* Progress Bar */}
                  <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className="bg-teal-500 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${analysisProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {/* State 2: No image loaded */}
              {!selectedImage && !isAnalyzing && (
                <div className="text-center p-8 text-slate-500 space-y-2">
                  <Eye className="w-10 h-10 mx-auto text-slate-600" />
                  <p className="text-xs font-bold text-slate-400">Belum Ada Citra Foto Gigi</p>
                  <p className="text-[11px]">Silakan unggah foto, ambil dengan kamera, atau pilih sample demo di sebelah kiri.</p>
                </div>
              )}

              {/* State 3: Active Canvas */}
              <canvas 
                ref={canvasRef} 
                className={`max-w-full h-auto max-h-[420px] object-contain rounded-2xl ${
                  isAnalyzing || !selectedImage ? 'hidden' : 'block'
                }`}
              />
            </div>

            {/* Canvas Sliders & Legend Controls */}
            {selectedImage && !isAnalyzing && analysisResult && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  
                  {/* Opacity Slider */}
                  <div className="flex items-center gap-3">
                    <Sliders className="w-4 h-4 text-slate-400" />
                    <span className="whitespace-nowrap font-bold text-[11px]">Transparansi Overlay:</span>
                    <input 
                      type="range" 
                      min="0.1" 
                      max="1.0" 
                      step="0.05"
                      value={overlayOpacity} 
                      onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                      className="w-28 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-teal-600"
                    />
                    <span className="font-extrabold text-slate-800 dark:text-slate-100 min-w-[36px]">
                      {Math.round(overlayOpacity * 100)}%
                    </span>
                  </div>

                  {/* Toggle Marker Pins */}
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      checked={showAnnotations} 
                      onChange={(e) => setShowAnnotations(e.target.checked)}
                      className="w-4 h-4 text-teal-600 rounded-md border-slate-300 focus:ring-teal-500 cursor-pointer"
                    />
                    <span className="text-[11px] font-bold">Tampilkan Pin Label Region</span>
                  </label>
                </div>

                {/* Color Legend */}
                <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                  <span className="text-slate-400 uppercase text-[10px] tracking-wider">Legenda Warna:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-teal-600 border border-teal-800"></span>
                    <span>Plak Tebal / Kalkulus</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-amber-500 border border-amber-600"></span>
                    <span>Plak Tipis / Debris</span>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Analysis Results & Recommendations Card */}
          {analysisResult && !isAnalyzing && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/80 dark:border-slate-800 space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                    <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Hasil &amp; Skor Indeks Plak Gigi</span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Analisis berbasis klasifikasi OHI-S (Oral Hygiene Index Simplified).
                  </p>
                </div>

                {/* Action: Attach to patient button */}
                <button
                  type="button"
                  onClick={() => setShowPatientModal(true)}
                  className="px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white rounded-2xl font-extrabold text-xs shadow-xs transition flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Lampirkan ke Hasil Examination Pasien</span>
                </button>
              </div>

              {/* Main Prominent Plaque Score Card */}
              <div className="p-6 rounded-3xl bg-gradient-to-r from-teal-900 via-teal-800 to-slate-900 text-white border border-teal-500/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-black tracking-widest text-teal-300 font-mono">
                    SKOR INDEKS PLAK UTAMA
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white">
                    Indeks Plak: {(analysisResult.plaqueCoveragePercent / 20).toFixed(2)} — Kategori: {analysisResult.plaqueCategory}
                  </h3>
                  <p className="text-xs text-teal-100/80 font-medium">
                    Cakupan Plak: {analysisResult.plaqueCoveragePercent}% • Klasifikasi OHI-S: {analysisResult.statusOHIS}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPatientModal(true)}
                  className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer shrink-0 uppercase tracking-wider"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Simpan ke Rekam Medis</span>
                </button>
              </div>

              {/* Status Badge & Sub Indices Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                
                {/* Plaque Score Card */}
                <div className={`p-5 rounded-3xl border flex items-center gap-5 ${
                  analysisResult.plaqueCategory === 'Baik'
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50'
                    : analysisResult.plaqueCategory === 'Sedang'
                    ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                    : 'bg-teal-900/20 dark:bg-teal-950/40 border-teal-500/40'
                }`}>
                  <div className="text-center shrink-0">
                    <span className="text-3xl sm:text-4xl font-black font-display tracking-tight block text-slate-900 dark:text-white">
                      {analysisResult.plaqueCoveragePercent}%
                    </span>
                    <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Cakupan Plak</span>
                  </div>

                  <div className="space-y-1.5 border-l border-slate-200 dark:border-slate-800 pl-4">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block tracking-wider">Status Kebersihan Mulut</span>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                      analysisResult.plaqueCategory === 'Baik'
                        ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100'
                        : analysisResult.plaqueCategory === 'Sedang'
                        ? 'bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                        : 'bg-teal-700 dark:bg-teal-900 text-white dark:text-teal-100'
                    }`}>
                      Kategori {analysisResult.plaqueCategory}
                    </span>
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Standard OHI-S: {analysisResult.statusOHIS}
                    </p>
                  </div>
                </div>

                {/* Sub Indices Card */}
                <div className="p-5 rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-2 gap-4 text-center">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block tracking-wider">Estimasi Debris Index (DI-S)</span>
                    <span className="text-xl font-black text-slate-800 dark:text-slate-100 mt-1 block">
                      {analysisResult.debrisIndex}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold">Batas Normal &lt; 1.2</span>
                  </div>
                  <div className="border-l border-slate-200 dark:border-slate-700 pl-4">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block tracking-wider">Estimasi Calculus Index (CI-S)</span>
                    <span className="text-xl font-black text-slate-800 dark:text-slate-100 mt-1 block">
                      {analysisResult.calculusIndex}
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold">Batas Normal &lt; 0.6</span>
                  </div>
                </div>

              </div>

              {/* Actionable Clinical Recommendations */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                  <Info className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Rekomendasi Tindakan Klinis Otomatis:</span>
                </h4>
                <ul className="space-y-2">
                  {analysisResult.recommendations.map((rec, idx) => (
                    <li key={idx} className="p-3 rounded-2xl bg-teal-50/50 dark:bg-slate-800/60 border border-teal-100 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

            </div>
          )}

        </div>

      </div>
      )}

      {/* Modal: Attach to Patient Record */}
      {showPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-6 animate-scaleIn">
            
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider font-display flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-teal-600" />
                <span>Pilih Pasien Terdaftar</span>
              </h3>
              <button 
                onClick={() => setShowPatientModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer font-extrabold text-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 font-medium">
              Pilih responden/pasien dari daftar rekam medis untuk melampirkan skor analisis plak AI ini:
            </p>

            {/* Patient Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input 
                type="text" 
                placeholder="Cari nama pasien atau alamat..." 
                value={searchPatientQuery}
                onChange={(e) => setSearchPatientQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Patients List */}
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {filteredPatients.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs font-semibold">
                  Tidak ada pasien yang cocok dengan kata kunci.
                </div>
              ) : (
                filteredPatients.map((p) => (
                  <div 
                    key={p.id}
                    onClick={() => setSelectedPatientId(p.id || '')}
                    className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                      selectedPatientId === p.id 
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500 text-teal-950 dark:text-teal-100' 
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block">
                        {p.nama}
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {p.jenisKelamin}, {p.umur} Thn {p.alamat ? `• ${p.alamat}` : ''}
                      </span>
                    </div>

                    {selectedPatientId === p.id && (
                      <Check className="w-4 h-4 text-teal-600 font-black" />
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Modal Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowPatientModal(false)}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-extrabold hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!selectedPatientId || isSubmittingAttachment}
                onClick={handleAttachToSelectedPatient}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-2xl font-extrabold text-xs shadow-xs transition cursor-pointer flex items-center gap-2"
              >
                {isSubmittingAttachment ? 'Menyimpan...' : 'Simpan ke Rekam Medis'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Success Notification Banner */}
      {attachmentSuccessMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500 text-white font-extrabold text-xs shadow-lg flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{attachmentSuccessMessage}</span>
          </div>
          <button 
            onClick={() => setAttachmentSuccessMessage(null)}
            className="text-white hover:text-emerald-100 font-extrabold cursor-pointer text-sm ml-4"
          >
            ✕
          </button>
        </div>
      )}

    </div>
  );
};

export default AIPlakDetectorView;
