import React, { useState } from 'react';
import { 
  Sparkles, 
  HelpCircle, 
  RotateCcw, 
  Check, 
  Table, 
  Eye, 
  X, 
  Info,
  ShieldAlert,
  Paintbrush
} from 'lucide-react';

interface OdontogramProps {
  teethStatus: Record<string, string>;
  onChange?: (toothNum: string, newStatus: string) => void;
  readOnly?: boolean;
}

// Standard Kemenkes 2014 & WHO Teeth Codes & Descriptions
export const KEMENKES_CODES = [
  { code: 'sou', label: 'sou - Gigi Sehat / Normal (Sound)', color: 'bg-emerald-100 text-emerald-800 border-emerald-300', category: 'normal' },
  { code: 'car', label: 'car - Karies / Gigi Berlubang (Caries - Merah)', color: 'bg-rose-100 text-rose-800 border-rose-300', category: 'caries' },
  { code: 'amf', label: 'amf - Tambalan Amalgam (Amalgam Filling - Hitam Penuh)', color: 'bg-slate-900 text-white border-slate-950', category: 'restoration' },
  { code: 'cof', label: 'cof - Tambalan Komposit / Sewarna Gigi (Composite - Hijau)', color: 'bg-emerald-600 text-white border-emerald-700', category: 'restoration' },
  { code: 'fis', label: 'fis - Fissure Sealant (Restorasi Pencegahan - Merah Muda)', color: 'bg-pink-100 text-pink-800 border-pink-300', category: 'prevention' },
  { code: 'gmc', label: 'gmc - Gold Metal Crown / Logam Emas (Merah)', color: 'bg-amber-100 text-amber-900 border-amber-300', category: 'prosthetics' },
  { code: 'nvt', label: 'nvt - Gigi Non-Vital (Mati)', color: 'bg-purple-100 text-purple-900 border-purple-300', category: 'endodontic' },
  { code: 'rct', label: 'rct - Perawatan Saluran Akar (Root Canal Treatment)', color: 'bg-purple-800 text-white border-purple-950', category: 'endodontic' },
  { code: 'mis', label: 'mis - Gigi Hilang Dicabut / Extracted (Silang X)', color: 'bg-slate-200 text-slate-800 border-slate-400', category: 'missing' },
  { code: 'non', label: 'non - Gigi Tidak Ada / Tidak Diketahui (NON)', color: 'bg-amber-100 text-amber-900 border-amber-300', category: 'missing' },
  { code: 'une', label: 'une - Un-Erupted / Belum Tumbuh (UNE)', color: 'bg-sky-100 text-sky-800 border-sky-300', category: 'erupt' },
  { code: 'pre', label: 'pre - Partial Erupt / Tumbuh Sebagian (PRE)', color: 'bg-indigo-100 text-indigo-800 border-indigo-300', category: 'erupt' },
  { code: 'rrx', label: 'rrx - Sisa Akar (Radix)', color: 'bg-orange-100 text-orange-900 border-orange-300', category: 'caries' },
  { code: 'cfr', label: 'cfr - Fraktur Mahkota (Crown Fracture #)', color: 'bg-red-100 text-red-900 border-red-300', category: 'trauma' },
  { code: 'fmc', label: 'fmc - Full Metal Crown (Mahkota Logam)', color: 'bg-yellow-100 text-yellow-900 border-yellow-400', category: 'prosthetics' },
  { code: 'poc', label: 'poc - Porcelain Crown (Mahkota Porselen)', color: 'bg-teal-100 text-teal-900 border-teal-300', category: 'prosthetics' },
  { code: 'ano', label: 'ano - Anomali Gigi (Pegshaped / Microdontia)', color: 'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300', category: 'anomaly' }
];

// Helper to determine primary status code from a teethStatus value
export function parseToothStatus(val: string | undefined, isDeciduous: boolean) {
  if (!val) return 'sou';
  
  const clean = val.toLowerCase().trim();
  if (clean === '0' || clean === 'a' || clean === 'sou' || clean === 'sound') return 'sou';
  if (clean === '1' || clean === 'b' || clean.includes('car') || clean.includes('karies')) return 'car';
  if (clean === '2' || clean === 'c') return 'car';
  if (clean === '3' || clean === 'd') return 'cof';
  if (clean === '4' || clean === 'e' || clean.includes('mis') || clean.includes('dicabut')) return 'mis';
  if (clean === '5' || clean === 'f') return 'mis';
  if (clean === '6' || clean === 'g' || clean.includes('fis')) return 'fis';
  if (clean === '7' || clean === 'h' || clean.includes('fmc') || clean.includes('poc')) return 'poc';
  if (clean === '8' || clean === 'i' || clean.includes('une')) return 'une';
  if (clean === '9' || clean === 'j' || clean.includes('non')) return 'non';
  if (clean.includes('amf')) return 'amf';
  if (clean.includes('cof')) return 'cof';
  if (clean.includes('gmc')) return 'gmc';
  if (clean.includes('rct')) return 'rct';
  if (clean.includes('nvt')) return 'nvt';
  if (clean.includes('rrx')) return 'rrx';
  if (clean.includes('pre')) return 'pre';
  if (clean.includes('cfr')) return 'cfr';
  if (clean.includes('ano')) return 'ano';

  return val;
}

// 5-Surface Interactive SVG Tooth Diagram Component
interface ToothDiagramProps {
  num: string;
  quadrant: number; // 1, 2, 3, 4, 5, 6, 7, 8
  isDeciduous: boolean;
  statusString: string;
  onClick?: () => void;
  readOnly?: boolean;
}

const GeometricToothSVG: React.FC<ToothDiagramProps> = ({
  num,
  quadrant,
  isDeciduous,
  statusString,
  onClick,
  readOnly
}) => {
  const parsedStatus = parseToothStatus(statusString, isDeciduous);
  
  // Quadrant orientation logic for Mesial / Distal / Vestibular / Lingual
  // Q1, Q4, Q5, Q8 (Right side of patient, Left side on screen):
  // Midline is on the RIGHT side. So Left = Distal (D), Right = Mesial (M)
  // Q2, Q3, Q6, Q7 (Left side of patient, Right side on screen):
  // Midline is on the LEFT side. So Left = Mesial (M), Right = Distal (D)
  const isRightOnScreen = [2, 3, 6, 7].includes(quadrant);
  
  // Parse surface details
  const cleanStr = (statusString || '').toUpperCase();
  const hasAmf = cleanStr.includes('AMF') || parsedStatus === 'amf';
  const hasCof = cleanStr.includes('COF') || parsedStatus === 'cof';
  const hasCar = cleanStr.includes('CAR') || parsedStatus === 'car';
  const hasFis = cleanStr.includes('FIS') || parsedStatus === 'fis';
  const hasGmc = cleanStr.includes('GMC') || parsedStatus === 'gmc';

  const isMissing = parsedStatus === 'mis' || cleanStr.includes('MIS');
  const isNon = parsedStatus === 'non';
  const isUnerupted = parsedStatus === 'une';
  const isPartial = parsedStatus === 'pre';
  const isRadix = parsedStatus === 'rrx';
  const isNonVital = parsedStatus === 'nvt';
  const isRCT = parsedStatus === 'rct';
  const isFracture = parsedStatus === 'cfr';
  const isCrown = ['fmc', 'poc', 'gmc'].includes(parsedStatus) || cleanStr.includes('FMC') || cleanStr.includes('POC') || cleanStr.includes('GMC');

  // Surface fill color calculator according to Kemenkes RI 2014:
  // - Amalgam/logam biasa (amf) = Solid Black (#1e293b)
  // - Composite/sewarna gigi (cof) = Hijau (#16a34a)
  // - Karies (car) / Logam emas (gmc) = Merah (#dc2626)
  // - Fissure sealant (fis) = Merah Muda / Pink (#ec4899)
  // - Normal (sou) = Putih (#ffffff)
  const getSurfaceColor = (surfaceCode: 'M' | 'O' | 'D' | 'V' | 'L') => {
    if (isMissing || isNon || isUnerupted) return '#f8fafc';

    const hasExplicitSurfaces = /[MODVL]/.test(cleanStr);
    const isSpecificSurface = cleanStr.includes(surfaceCode);

    if (hasExplicitSurfaces && !isSpecificSurface) {
      return '#ffffff';
    }

    if (hasAmf) return '#1e293b'; // Hitam (Amalgam)
    if (hasCof) return '#16a34a'; // Hijau (Komposit)
    if (hasCar || hasGmc) return '#dc2626'; // Merah (Karies / Gold Metal)
    if (hasFis) return '#ec4899'; // Merah Muda (Fissure Sealant)

    return '#ffffff'; // Default sound
  };

  const vColor = getSurfaceColor('V');
  const lColor = getSurfaceColor('L');
  const oColor = getSurfaceColor('O');
  const leftColor = isRightOnScreen ? getSurfaceColor('M') : getSurfaceColor('D');
  const rightColor = isRightOnScreen ? getSurfaceColor('D') : getSurfaceColor('M');

  return (
    <div 
      onClick={!readOnly ? onClick : undefined}
      className={`flex flex-col items-center justify-center p-1 rounded-xl transition-all duration-200 ${
        readOnly ? '' : 'cursor-pointer hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:scale-105 active:scale-95'
      }`}
      title={`Gigi ${num} - Kemenkes Status: ${statusString || 'sou'}`}
    >
      {/* Top Badge for special status text (NON, UNE, PRE) */}
      <div className="h-4 flex items-center justify-center text-[9px] font-black font-mono">
        {isNon && <span className="text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950 px-1 rounded">NON</span>}
        {isUnerupted && <span className="text-sky-700 dark:text-sky-400 bg-sky-100 dark:bg-sky-950 px-1 rounded">UNE</span>}
        {isPartial && <span className="text-indigo-700 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-950 px-1 rounded">PRE</span>}
      </div>

      {/* Tooth Number Header */}
      <span className={`text-[11px] font-black font-mono mb-1 ${
        isDeciduous ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
      }`}>
        {num}
      </span>

      {/* Geometric Tooth Box SVG (Standard 36x36 5-Surface Kemenkes Box) */}
      <div className="relative w-9 h-9 border-2 border-slate-800 dark:border-slate-300 bg-white shadow-2xs rounded-xs overflow-hidden">
        <svg viewBox="0 0 36 36" className="w-full h-full">
          {/* Top Trapezoid: Vestibular / Bukal (V) */}
          <polygon points="0,0 36,0 26,10 10,10" fill={vColor} stroke="#1e293b" strokeWidth="1" />
          
          {/* Bottom Trapezoid: Lingual / Palatal (L) */}
          <polygon points="0,36 36,36 26,26 10,26" fill={lColor} stroke="#1e293b" strokeWidth="1" />
          
          {/* Left Trapezoid (Mesial or Distal) */}
          <polygon points="0,0 10,10 10,26 0,36" fill={leftColor} stroke="#1e293b" strokeWidth="1" />
          
          {/* Right Trapezoid (Distal or Mesial) */}
          <polygon points="36,0 26,10 26,26 36,36" fill={rightColor} stroke="#1e293b" strokeWidth="1" />
          
          {/* Center Square: Occlusal / Incisal (O/I) */}
          <polygon points="10,10 26,10 26,26 10,26" fill={oColor} stroke="#1e293b" strokeWidth="1" />

          {/* OVERLAY SYMBOLS according to Kemenkes 2014 Standard */}
          
          {/* Missing Tooth (mis): Solid Cross X */}
          {isMissing && (
            <g stroke="#dc2626" strokeWidth="3.5" strokeLinecap="round">
              <line x1="2" y1="2" x2="34" y2="34" />
              <line x1="34" y1="2" x2="2" y2="34" />
            </g>
          )}

          {/* Sisa Akar (rrx): V Root Cross Symbol */}
          {isRadix && (
            <g stroke="#ea580c" strokeWidth="3.5" strokeLinecap="round" fill="none">
              <path d="M 6 4 L 18 32 L 30 4" />
            </g>
          )}

          {/* Crown Fracture (cfr): Hashtag / Fracture symbol */}
          {isFracture && (
            <g stroke="#ef4444" strokeWidth="2.5">
              <line x1="4" y1="12" x2="32" y2="24" strokeDasharray="3,2" />
              <line x1="10" y1="4" x2="26" y2="32" strokeDasharray="3,2" />
            </g>
          )}

          {/* Crown (fmc / poc / gmc): Framed Outer Border */}
          {isCrown && (
            <rect x="2" y="2" width="32" height="32" fill="none" stroke="#0d9488" strokeWidth="3" strokeDasharray="4,2" />
          )}
        </svg>

        {/* Composite Hatching Pattern Overlay for cof */}
        {hasCof && !isMissing && (
          <div className="absolute inset-0 pointer-events-none opacity-25 bg-[radial-gradient(#16a34a_1px,transparent_1px)] [background-size:4px_4px]"></div>
        )}
      </div>

      {/* Root Tip Endodontic Symbol (nvt / rct) */}
      <div className="h-3 flex items-center justify-center mt-0.5">
        {(isNonVital || isRCT) && (
          <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[8px] border-b-slate-900 dark:border-b-purple-400" title={isRCT ? 'Perawatan Saluran Akar (RCT)' : 'Gigi Non-Vital (NVT)'} />
        )}
      </div>

      {/* Code Text Footer Badge */}
      <span className="text-[10px] font-black text-slate-600 dark:text-slate-300 font-mono truncate max-w-[48px] text-center">
        {statusString || 'sou'}
      </span>
    </div>
  );
};

export default function Odontogram({ teethStatus, onChange, readOnly = false }: OdontogramProps) {
  const [activeTab, setActiveTab] = useState<'diagram' | 'table' | 'legend'>('diagram');
  const [selectedTooth, setSelectedTooth] = useState<string | null>(null);
  
  // State for interactive surface picker in modal
  const [selectedSurfaces, setSelectedSurfaces] = useState<Record<string, boolean>>({
    M: false,
    O: true,
    D: false,
    V: false,
    L: false
  });
  const [selectedColorMaterial, setSelectedColorMaterial] = useState<'car' | 'amf' | 'cof' | 'fis' | 'gmc'>('car');
  const [customSurfaceInput, setCustomSurfaceInput] = useState<string>('');

  // Tooth Groups according to FDI Two-Digit Standard
  const upperRightPerm = ['18', '17', '16', '15', '14', '13', '12', '11'];
  const upperLeftPerm = ['21', '22', '23', '24', '25', '26', '27', '28'];
  
  const upperRightDecid = ['55', '54', '53', '52', '51'];
  const upperLeftDecid = ['61', '62', '63', '64', '65'];
  
  const lowerRightDecid = ['85', '84', '83', '82', '81'];
  const lowerLeftDecid = ['71', '72', '73', '74', '75'];
  
  const lowerRightPerm = ['48', '47', '46', '45', '44', '43', '42', '41'];
  const lowerLeftPerm = ['31', '32', '33', '34', '35', '36', '37', '38'];

  // Handle Tooth Selection Modal Apply
  const handleApplyToothStatus = (code: string) => {
    if (selectedTooth && onChange) {
      onChange(selectedTooth, code);
      setSelectedTooth(null);
    }
  };

  // Build MODVL surface string from selected surfaces and material code
  const handleApplySurfaceColors = () => {
    const activeSurfaces = Object.keys(selectedSurfaces).filter(s => selectedSurfaces[s]).join('');
    if (!activeSurfaces) {
      handleApplyToothStatus(selectedColorMaterial);
    } else {
      handleApplyToothStatus(`${activeSurfaces} ${selectedColorMaterial}`);
    }
  };

  const toggleSurface = (surf: string) => {
    setSelectedSurfaces(prev => ({ ...prev, [surf]: !prev[surf] }));
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-6 shadow-xs" id="odontogram-visual-card">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Sparkles className="w-5 h-5" />
            </span>
            <h3 className="text-base font-black text-slate-900 dark:text-white font-display tracking-tight">
              Odontogram
            </h3>
          </div>
        </div>

        {/* View Mode Controls */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('diagram')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'diagram'
                ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Diagram 2D</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'table'
                ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Tabel Rekam Medik</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('legend')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'legend'
                ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Panduan Simbol</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DIAGRAM 2D INTERAKTIF ODONTOGRAM */}
      {activeTab === 'diagram' && (
        <div className="space-y-6 animate-fadeIn">
          
          {/* Interactive Odontogram Grid */}
          <div className="overflow-x-auto pb-4 scrollbar-thin">
            <div className="min-w-[800px] space-y-6 p-2 bg-slate-50/50 dark:bg-slate-850/50 rounded-3xl border border-slate-200/60 dark:border-slate-800">
              
              {/* UPPER DENTITION (RA / Maxilla) */}
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[11px] font-black text-slate-500 uppercase tracking-widest px-4 pt-2 font-display">
                  <span>RA KANAN (MAXILLA RIGHT - Q1 &amp; Q5)</span>
                  <span>RA KIRI (MAXILLA LEFT - Q2 &amp; Q6)</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {/* Q1: Permanent Upper Right (18 to 11) */}
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {upperRightPerm.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={1}
                        isDeciduous={false}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>

                  {/* Midline Divider */}
                  <div className="w-[3px] bg-teal-500 self-stretch rounded-full my-1"></div>

                  {/* Q2: Permanent Upper Left (21 to 28) */}
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {upperLeftPerm.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={2}
                        isDeciduous={false}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>
                </div>

                {/* Upper Deciduous Row (55-51 | 61-65) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-teal-50/40 dark:bg-slate-900 p-2 rounded-2xl border border-teal-100 dark:border-slate-800">
                    <div className="col-span-3"></div>
                    {upperRightDecid.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={5}
                        isDeciduous={true}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>

                  <div className="w-[3px] bg-teal-500/50 self-stretch rounded-full"></div>

                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-teal-50/40 dark:bg-slate-900 p-2 rounded-2xl border border-teal-100 dark:border-slate-800">
                    {upperLeftDecid.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={6}
                        isDeciduous={true}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                    <div className="col-span-3"></div>
                  </div>
                </div>
              </div>

              {/* Occlusal Midline Axis */}
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t-2 border-dashed border-teal-300 dark:border-teal-800"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-teal-600 text-white font-extrabold text-[10px] px-3 py-0.5 rounded-full uppercase tracking-widest shadow-2xs">
                    Garis Occlusal / Midline
                  </span>
                </div>
              </div>

              {/* LOWER DENTITION (RB / Mandible) */}
              <div className="space-y-3">
                {/* Lower Deciduous Row (85-81 | 71-75) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-teal-50/40 dark:bg-slate-900 p-2 rounded-2xl border border-teal-100 dark:border-slate-800">
                    <div className="col-span-3"></div>
                    {lowerRightDecid.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={8}
                        isDeciduous={true}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>

                  <div className="w-[3px] bg-teal-500/50 self-stretch rounded-full"></div>

                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-teal-50/40 dark:bg-slate-900 p-2 rounded-2xl border border-teal-100 dark:border-slate-800">
                    {lowerLeftDecid.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={7}
                        isDeciduous={true}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                    <div className="col-span-3"></div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {/* Q4: Permanent Lower Right (48 to 41) */}
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {lowerRightPerm.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={4}
                        isDeciduous={false}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>

                  <div className="w-[3px] bg-teal-500 self-stretch rounded-full my-1"></div>

                  {/* Q3: Permanent Lower Left (31 to 38) */}
                  <div className="flex-1 grid grid-cols-8 gap-1 justify-items-center bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {lowerLeftPerm.map(num => (
                      <GeometricToothSVG
                        key={num}
                        num={num}
                        quadrant={3}
                        isDeciduous={false}
                        statusString={teethStatus[num] || 'sou'}
                        onClick={() => setSelectedTooth(num)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex justify-between items-center text-[11px] font-black text-slate-500 uppercase tracking-widest px-4 pb-2 font-display">
                  <span>RB KANAN (MANDIBLE RIGHT - Q4 &amp; Q8)</span>
                  <span>RB KIRI (MANDIBLE LEFT - Q3 &amp; Q7)</span>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TABEL REKAM MEDIK ODONTOGRAM FORMULIR KEMENKES */}
      {activeTab === 'table' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-medium">
            Formulir Rekam Medik Odontogram standar Kemenkes RI 2014 mencatat riwayat per-gigi secara sistematis.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Table Permanent Teeth */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="bg-slate-900 text-white p-3 text-xs font-black uppercase tracking-wider font-display">
                Catatan Gigi Tetap (Permanent Dentition)
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {[...upperRightPerm, ...upperLeftPerm, ...lowerRightPerm, ...lowerLeftPerm].map(num => (
                  <div key={num} className="p-2.5 text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200">Gigi {num}</span>
                    <span className="font-extrabold font-mono text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2.5 py-1 rounded-lg border border-teal-200/50">
                      {teethStatus[num] || 'sou'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Table Deciduous Teeth */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="bg-teal-800 text-white p-3 text-xs font-black uppercase tracking-wider font-display">
                Catatan Gigi Sulung (Deciduous Dentition)
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {[...upperRightDecid, ...upperLeftDecid, ...lowerRightDecid, ...lowerLeftDecid].map(num => (
                  <div key={num} className="p-2.5 text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <span className="font-bold font-mono text-emerald-700 dark:text-emerald-400">Gigi {num}</span>
                    <span className="font-extrabold font-mono text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 px-2.5 py-1 rounded-lg border border-teal-200/50">
                      {teethStatus[num] || 'sou'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PANDUAN SIMBOL & SINGKATAN KEMENKES 2014 */}
      {activeTab === 'legend' && (
        <div className="space-y-6 animate-fadeIn">
          
          {/* Rules Summary */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-3">
            <h4 className="font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-display flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-teal-600" />
              Ketentuan Penulisan &amp; Pewarnaan Odontogram Kemenkes RI 2014:
            </h4>
            <ul className="list-disc list-inside space-y-1.5 text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
              <li>Penulisan menggunakan penomoran dua digit <strong>FDI (Fédération Dentaire Internationale)</strong>.</li>
              <li>Lokasi permukaan karies/tambalan ditulis huruf besar di depan: <strong>MODVL</strong> (M = Mesial, O = Occlusal, D = Distal, V = Vestibular/Bukal, L = Lingual/Palatal).</li>
              <li><strong className="text-red-600 font-bold">Warna Merah</strong>: Caries (gigi berlubang) atau logam berwarna emas (gmc).</li>
              <li><strong className="text-slate-900 dark:text-white font-bold">Warna Hitam Penuh</strong>: Tambalan Amalgam / Logam biasa (amf).</li>
              <li><strong className="text-emerald-600 font-bold">Warna Hijau</strong>: Restorasi sewarna gigi / Komposit (cof).</li>
              <li><strong className="text-pink-600 font-bold">Warna Merah Muda / Pink</strong>: Fissure Sealant / restorasi pencegahan (fis).</li>
              <li><strong>Gigi Hilang (mis)</strong>: Tanda silang X penuh pada gambar gigi.</li>
            </ul>
          </div>

          {/* Reference Table of Codes */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="bg-slate-900 text-white p-3 text-xs font-black uppercase tracking-wider font-display">
              Daftar Singkatan Kondisi Gigi &amp; Simbol Medis
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-4 bg-white dark:bg-slate-900 text-xs">
              {KEMENKES_CODES.map(item => (
                <div key={item.code} className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 flex items-start gap-2.5 bg-slate-50/50 dark:bg-slate-850">
                  <span className={`px-2 py-0.5 rounded font-black font-mono text-[11px] border shrink-0 ${item.color}`}>
                    {item.code}
                  </span>
                  <span className="text-[11px] text-slate-700 dark:text-slate-300 font-semibold leading-snug">
                    {item.label.substring(item.code.length + 3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE TOOTH EDIT MODAL WITH 5-SURFACE COLOR PICKER */}
      {selectedTooth && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full space-y-5 shadow-2xl my-8">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-teal-600 text-white font-mono font-black text-base flex items-center justify-center shadow-xs">
                  {selectedTooth}
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase font-display tracking-wider">
                    Pemeriksaan Gigi {selectedTooth}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Status saat ini: <strong className="font-mono text-teal-600 bg-teal-50 dark:bg-teal-950 px-2 py-0.5 rounded">{teethStatus[selectedTooth] || 'sou'}</strong>
                  </p>
                </div>
              </div>

              <button 
                type="button"
                onClick={() => setSelectedTooth(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* SECTION 1: INTERACTIVE 5-SURFACE MODVL & COLOR PICKER */}
            <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
              <span className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-wider block font-display flex items-center gap-1.5">
                <Paintbrush className="w-4 h-4 text-teal-600" />
                1. Pemetaan Permukaan &amp; Pewarnaan Kemenkes:
              </span>

              {/* Surface Toggles (MODVL) */}
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                  Pilih Permukaan Gigi (Klik MODVL):
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { key: 'M', label: 'Mesial (M)' },
                    { key: 'O', label: 'Occlusal (O)' },
                    { key: 'D', label: 'Distal (D)' },
                    { key: 'V', label: 'Vestibular (V)' },
                    { key: 'L', label: 'Lingual (L)' }
                  ].map(surf => (
                    <button
                      key={surf.key}
                      type="button"
                      onClick={() => toggleSurface(surf.key)}
                      className={`py-2 rounded-xl font-mono font-extrabold text-xs transition cursor-pointer flex flex-col items-center justify-center border ${
                        selectedSurfaces[surf.key]
                          ? 'bg-teal-600 text-white border-teal-700 shadow-xs scale-102'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{surf.key}</span>
                      <span className="text-[8px] opacity-80 font-sans">{surf.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Color & Material Selector */}
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">
                  Pilih Bahan / Ketentuan Warna Kemenkes:
                </span>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedColorMaterial('car')}
                    className={`p-2.5 rounded-xl border font-bold transition cursor-pointer flex items-center gap-2 ${
                      selectedColorMaterial === 'car'
                        ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-red-600 shrink-0"></span>
                    <span>🔴 Karies (car) - Merah</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedColorMaterial('amf')}
                    className={`p-2.5 rounded-xl border font-bold transition cursor-pointer flex items-center gap-2 ${
                      selectedColorMaterial === 'amf'
                        ? 'bg-slate-900 text-white border-slate-950 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-slate-950 border border-slate-400 shrink-0"></span>
                    <span>⬛ Amalgam (amf) - Hitam</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedColorMaterial('cof')}
                    className={`p-2.5 rounded-xl border font-bold transition cursor-pointer flex items-center gap-2 ${
                      selectedColorMaterial === 'cof'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 shrink-0"></span>
                    <span>🟩 Komposit (cof) - Hijau</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedColorMaterial('fis')}
                    className={`p-2.5 rounded-xl border font-bold transition cursor-pointer flex items-center gap-2 ${
                      selectedColorMaterial === 'fis'
                        ? 'bg-pink-50 dark:bg-pink-950/60 border-pink-500 text-pink-900 dark:text-pink-200 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-pink-500 shrink-0"></span>
                    <span>💖 Sealant (fis) - Pink</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedColorMaterial('gmc')}
                    className={`p-2.5 rounded-xl border font-bold transition cursor-pointer flex items-center gap-2 col-span-2 ${
                      selectedColorMaterial === 'gmc'
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-900 dark:text-amber-200 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-red-600 border border-amber-400 shrink-0"></span>
                    <span>🔴 Mahkota Logam Emas (gmc) - Warna Merah</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleApplySurfaceColors}
                className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>Terapkan Warna ke Gigi {selectedTooth}</span>
              </button>
            </div>

            {/* SECTION 2: QUICK KEMENKES CODE SELECTOR */}
            <div className="space-y-3">
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider block font-display">
                2. Pilihan Kondisi Gigi Langsung:
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1 pr-2 scrollbar-thin">
                {KEMENKES_CODES.map(c => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleApplyToothStatus(c.code)}
                    className={`p-2 rounded-xl text-left border transition cursor-pointer flex flex-col justify-between hover:scale-102 ${
                      teethStatus[selectedTooth] === c.code 
                        ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 shadow-xs' 
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-black font-mono text-xs text-teal-800 dark:text-teal-300">
                      {c.code}
                    </span>
                    <span className="text-[10px] text-slate-600 dark:text-slate-300 font-semibold truncate mt-0.5">
                      {c.label.split('-')[1] || c.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* SECTION 3: CUSTOM NOTATION STRING INPUT */}
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider block font-display">
                3. Input Notasi Khusus (Bebas / Kombinasi):
              </span>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Contoh: O car-rct, MO amf-nvt, cfr 1/2 insisal..."
                  value={customSurfaceInput}
                  onChange={(e) => setCustomSurfaceInput(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customSurfaceInput.trim()) {
                      handleApplyToothStatus(customSurfaceInput.trim());
                      setCustomSurfaceInput('');
                    }
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0"
                >
                  Simpan Notasi
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => handleApplyToothStatus('sou')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset ke Normal (sou)
              </button>

              <button
                type="button"
                onClick={() => setSelectedTooth(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
              >
                Tutup
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
