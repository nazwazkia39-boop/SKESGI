import { RespondentData } from '../types';
import { DUMMY_RESPONDENTS_100 } from '../data/dummyRespondents';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

export function formatSurveyorName(createdBy?: string): string {
  if (!createdBy || createdBy === 'Anonim') return 'Petugas Kesehatan';
  if (createdBy.includes('@')) {
    const parts = createdBy.split('@')[0];
    if (parts.toLowerCase() === 'nazwazkia39' || parts.toLowerCase() === 'nazwazkia') {
      return 'Nazwa Azkia';
    }
    if (parts.toLowerCase() === 'derumarahlaut') {
      return 'Deru Marahlaut';
    }
    return parts
      .replace(/[._-]/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
  }
  return createdBy;
}

export function formatPekerjaan(pekerjaan?: string): string {
  if (!pekerjaan) return 'Tidak Diketahui';
  const clean = pekerjaan.trim();
  switch (clean) {
    case 'PELAJAR/MAHASISWA': return 'Pelajar / Mahasiswa';
    case 'PEGAWAI SWASTA': return 'Pegawai Swasta';
    case 'WIRASWASTA/WIRAUSAHA': return 'Wiraswasta / Wirausaha';
    case 'ASN/PNS/PPPK': return 'ASN / PNS / PPPK';
    case 'TNI/POLRI': return 'TNI / POLRI';
    case 'PEGAWAI BUMN': return 'Pegawai BUMN';
    case 'PENGURUS/IBU RUMAH TANGGA': return 'Ibu Rumah Tangga';
    case 'ASISTEN RUMAH TANGGA': return 'Asisten Rumah Tangga';
    case 'TIDAK BEKERJA': return 'Tidak Bekerja';
    default:
      return clean.toLowerCase().replace(/(?:^|\s|\/)\w/g, match => match.toUpperCase());
  }
}

export interface InstansiConfig {
  nama: string;
  alamat: string;
  telepon: string;
  kepala: string;
  nip: string;
}

export function getInstansiConfig(): InstansiConfig {
  const defaultConfig: InstansiConfig = {
    nama: 'PUSKESMAS / KLINIK HEALTH DENTAL CARE',
    alamat: 'Jl. Kesehatan Gigi No. 12, Bandung, Jawa Barat',
    telepon: '(022) 7208192',
    kepala: 'drg. Sarah Rahmania, Sp.KGA',
    nip: 'NIP. 19880514 201201 2 003'
  };

  try {
    const saved = localStorage.getItem('dentasync_instansi_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...defaultConfig, ...parsed };
    }
  } catch (e) {
    console.error('Failed to parse instansi config', e);
  }
  return defaultConfig;
}

// 1. Calculate Statistics
export function formatReferralTarget(target?: string): string {
  if (!target || target === 'tidak_dirujuk') return 'Tidak Dirujuk';
  switch (target.toLowerCase()) {
    case 'puskesmas': return 'Puskesmas';
    case 'rs_umum': return 'RS Umum';
    case 'rsgm_rskgm': return 'RSGM';
    case 'klinik_pratama': return 'Klinik Pratama';
    case 'klinik_utama': return 'Klinik Utama';
    default:
      return target.replace(/_/g, ' ').toUpperCase();
  }
}

export interface SurveyStats {
  totalRespondents: number;
  
  // Pendidikan Breakdown
  pendidikanBreakdown: Record<string, number>;
  pendidikanFilledCount: number;
  
  // Pekerjaan Breakdown
  pekerjaanBreakdown: Record<string, number>;
  pekerjaanFilledCount: number;
  
  // Jenis Kelamin Breakdown
  genderBreakdown: Record<string, number>;
  genderFilledCount: number;
  
  // Kelompok Umur Breakdown
  ageGroupBreakdown: Record<string, number>;
  ageGroupFilledCount: number;
  
  // Gigi Sulung (Deciduous) Averages
  gigiSulungAvg: {
    sehat: number;
    karies: number;
    dicabutKaries: number;
    tumpatanKaries: number;
    tumpatanTanpaKaries: number;
    dicabutSebabLain: number;
    fissureSealant: number;
    protesaCekat: number;
    tidakTumbuh: number;
    lainLain: number;
  };
  
  // Gigi Tetap (Permanent) Averages
  gigiTetapAvg: {
    sehat: number;
    karies: number;
    dicabutKaries: number;
    tumpatanKaries: number;
    tumpatanTanpaKaries: number;
    dicabutSebabLain: number;
    fissureSealant: number;
    protesaCekat: number;
    tidakTumbuh: number;
    lainLain: number;
  };
  
  // Indices Averages
  indexAvg: {
    d: number;      // Gigi sulung karies
    e: number;      // Gigi sulung dicabut karies
    f: number;      // Gigi sulung tumpatan tanpa karies
    deft: number;   // Gigi sulung d+e+f
    D: number;      // Gigi tetap karies
    M: number;      // Gigi tetap dicabut karies
    F: number;      // Gigi tetap tumpatan tanpa karies
    dmft: number;   // Gigi tetap D+M+F
  };

  // Caries Prevalence
  prevalence: {
    hasCariesCount: number;
    hasCariesPct: number;
    cariesFreeCount: number;
    cariesFreePct: number;
  };

  // OHI-S Hygiene Index
  ohisStats: {
    meanDis: number;
    meanCis: number;
    meanOhis: number;
    baikCount: number;
    baikPct: number;
    sedangCount: number;
    sedangPct: number;
    burukCount: number;
    burukPct: number;
  };
  
  // Mukosa State percentages
  mukosaPct: {
    gusiBerdarah: number;
    lesiMukosaOral: number;
  };
  
  // Rencana Tindak Lanjut percentages
  tindakLanjutPct: {
    perluPerawatanSegera: number;
    perluPerawatanTidakSegera: number;
    perluDirujuk: number;
    dirujukKePuskesmas: number;
    dirujukKeRSUmum: number;
    dirujukKeRSGM: number;
    dirujukKeKlinikPratama: number;
    dirujukKeKlinikUtama: number;
  };
}

export function calculateSurveyStats(respondents: RespondentData[]): SurveyStats {
  const total = respondents.length;
  
  const stats: SurveyStats = {
    totalRespondents: total,
    pendidikanBreakdown: { 'SD': 0, 'SMP': 0, 'SMA': 0, 'Diploma': 0, 'S1/D4': 0, 'S2': 0, 'S3': 0, 'Tidak Sekolah': 0 },
    pendidikanFilledCount: 0,
    pekerjaanBreakdown: { 'ASN/PNS/PPPK': 0, 'TNI/POLRI': 0, 'PEGAWAI BUMN': 0, 'PEGAWAI SWASTA': 0, 'WIRASWASTA/WIRAUSAHA': 0, 'PELAJAR/MAHASISWA': 0, 'PENGURUS/IBU RUMAH TANGGA': 0, 'ASISTEN RUMAH TANGGA': 0, 'TIDAK BEKERJA': 0 },
    pekerjaanFilledCount: 0,
    genderBreakdown: { 'Laki-laki': 0, 'Perempuan': 0 },
    genderFilledCount: 0,
    ageGroupBreakdown: { '5-10': 0, '10-18': 0, '18-60': 0, '60+': 0 },
    ageGroupFilledCount: 0,
    
    gigiSulungAvg: { sehat: 0, karies: 0, dicabutKaries: 0, tumpatanKaries: 0, tumpatanTanpaKaries: 0, dicabutSebabLain: 0, fissureSealant: 0, protesaCekat: 0, tidakTumbuh: 0, lainLain: 0 },
    gigiTetapAvg: { sehat: 0, karies: 0, dicabutKaries: 0, tumpatanKaries: 0, tumpatanTanpaKaries: 0, dicabutSebabLain: 0, fissureSealant: 0, protesaCekat: 0, tidakTumbuh: 0, lainLain: 0 },
    
    indexAvg: { d: 0, e: 0, f: 0, deft: 0, D: 0, M: 0, F: 0, dmft: 0 },
    prevalence: { hasCariesCount: 0, hasCariesPct: 0, cariesFreeCount: 0, cariesFreePct: 0 },
    ohisStats: { meanDis: 0, meanCis: 0, meanOhis: 0, baikCount: 0, baikPct: 0, sedangCount: 0, sedangPct: 0, burukCount: 0, burukPct: 0 },
    mukosaPct: { gusiBerdarah: 0, lesiMukosaOral: 0 },
    tindakLanjutPct: { perluPerawatanSegera: 0, perluPerawatanTidakSegera: 0, perluDirujuk: 0, dirujukKePuskesmas: 0, dirujukKeRSUmum: 0, dirujukKeRSGM: 0, dirujukKeKlinikPratama: 0, dirujukKeKlinikUtama: 0 }
  };

  if (total === 0) return stats;

  let gsSehatSum = 0, gsKariesSum = 0, gsDicabutKariesSum = 0, gsTumpatanKariesSum = 0, gsTumpatanTanpaKariesSum = 0, gsDicabutSebabLainSum = 0, gsFissureSum = 0, gsProtesaSum = 0, gsTidakTumbuhSum = 0, gsLainSum = 0;
  let gtSehatSum = 0, gtKariesSum = 0, gtDicabutKariesSum = 0, gtTumpatanKariesSum = 0, gtTumpatanTanpaKariesSum = 0, gtDicabutSebabLainSum = 0, gtFissureSum = 0, gtProtesaSum = 0, gtTidakTumbuhSum = 0, gtLainSum = 0;
  
  let gusiBerdarahCount = 0;
  let lesiMukosaCount = 0;
  
  let rwtSegeraCount = 0;
  let rwtTidakSegeraCount = 0;
  let rwtRujukCount = 0;
  let rujPuskesmasCount = 0;
  let rujRSUmumCount = 0;
  let rujRSGMCount = 0;
  let rujPratamaCount = 0;
  let rujUtamaCount = 0;

  let hasCariesCount = 0;
  let cariesFreeCount = 0;

  let sumOhis = 0, sumDis = 0, sumCis = 0, ohisCount = 0;
  let baikCount = 0, sedangCount = 0, burukCount = 0;

  respondents.forEach(r => {
    // Breakdown Pendidikan (ignore optional values if empty)
    if (r.pendidikan) {
      stats.pendidikanBreakdown[r.pendidikan] = (stats.pendidikanBreakdown[r.pendidikan] || 0) + 1;
      stats.pendidikanFilledCount++;
    }
    // Breakdown Pekerjaan
    if (r.pekerjaan) {
      stats.pekerjaanBreakdown[r.pekerjaan] = (stats.pekerjaanBreakdown[r.pekerjaan] || 0) + 1;
      stats.pekerjaanFilledCount++;
    }
    // Breakdown Gender
    if (r.jenisKelamin) {
      stats.genderBreakdown[r.jenisKelamin] = (stats.genderBreakdown[r.jenisKelamin] || 0) + 1;
      stats.genderFilledCount++;
    }
    // Breakdown Kelompok Umur
    if (r.kelompokUmur) {
      stats.ageGroupBreakdown[r.kelompokUmur] = (stats.ageGroupBreakdown[r.kelompokUmur] || 0) + 1;
      stats.ageGroupFilledCount++;
    }

    // Gigi Sulung sums
    const dVal = r.gigiSulung?.karies || 0;
    const eVal = r.gigiSulung?.dicabutKaries || 0;
    const fVal = r.gigiSulung?.tumpatanTanpaKaries || 0;

    gsSehatSum += r.gigiSulung?.sehat || 0;
    gsKariesSum += dVal;
    gsDicabutKariesSum += eVal;
    gsTumpatanKariesSum += r.gigiSulung?.tumpatanKaries || 0;
    gsTumpatanTanpaKariesSum += fVal;
    gsDicabutSebabLainSum += r.gigiSulung?.dicabutSebabLain || 0;
    gsFissureSum += r.gigiSulung?.fissureSealant || 0;
    gsProtesaSum += r.gigiSulung?.protesaCekat || 0;
    gsTidakTumbuhSum += r.gigiSulung?.tidakTumbuh || 0;
    gsLainSum += r.gigiSulung?.lainLain || 0;

    // Gigi Tetap sums
    const DVal = r.gigiTetap?.karies || 0;
    const MVal = r.gigiTetap?.dicabutKaries || 0;
    const FVal = r.gigiTetap?.tumpatanTanpaKaries || 0;

    gtSehatSum += r.gigiTetap?.sehat || 0;
    gtKariesSum += DVal;
    gtDicabutKariesSum += MVal;
    gtTumpatanKariesSum += r.gigiTetap?.tumpatanKaries || 0;
    gtTumpatanTanpaKariesSum += FVal;
    gtDicabutSebabLainSum += r.gigiTetap?.dicabutSebabLain || 0;
    gtFissureSum += r.gigiTetap?.fissureSealant || 0;
    gtProtesaSum += r.gigiTetap?.protesaCekat || 0;
    gtTidakTumbuhSum += r.gigiTetap?.tidakTumbuh || 0;
    gtLainSum += r.gigiTetap?.lainLain || 0;

    // Caries prevalence check
    if (dVal > 0 || DVal > 0) {
      hasCariesCount++;
    }
    if (dVal === 0 && eVal === 0 && fVal === 0 && DVal === 0 && MVal === 0 && FVal === 0) {
      cariesFreeCount++;
    }

    // OHI-S
    if (r.ohis) {
      ohisCount++;
      const dis = r.ohis.dis ?? 0;
      const cis = r.ohis.cis ?? 0;
      const score = r.ohis.ohisScore ?? (dis + cis);
      sumDis += dis;
      sumCis += cis;
      sumOhis += score;
      const kat = r.ohis.kategori || (score <= 1.2 ? 'Baik' : score <= 3.0 ? 'Sedang' : 'Buruk');
      if (kat === 'Baik') baikCount++;
      else if (kat === 'Sedang') sedangCount++;
      else if (kat === 'Buruk') burukCount++;
    }

    // Mukosa
    if (r.mukosa?.gusiBerdarah) gusiBerdarahCount++;
    if (r.mukosa?.lesiMukosaOral) lesiMukosaCount++;

    // RTL
    if (r.tindakLanjut?.perluPerawatanSegera) rwtSegeraCount++;
    if (r.tindakLanjut?.perluPerawatanTidakSegera) rwtTidakSegeraCount++;
    if (r.tindakLanjut?.perluDirujuk) rwtRujukCount++;
    
    if (r.tindakLanjut?.dirujukKe === 'puskesmas') rujPuskesmasCount++;
    else if (r.tindakLanjut?.dirujukKe === 'rs_umum') rujRSUmumCount++;
    else if (r.tindakLanjut?.dirujukKe === 'rsgm_rskgm') rujRSGMCount++;
    else if (r.tindakLanjut?.dirujukKe === 'klinik_pratama') rujPratamaCount++;
    else if (r.tindakLanjut?.dirujukKe === 'klinik_utama') rujUtamaCount++;
  });

  // Calculate Averages for Gigi Sulung
  stats.gigiSulungAvg = {
    sehat: gsSehatSum / total,
    karies: gsKariesSum / total,
    dicabutKaries: gsDicabutKariesSum / total,
    tumpatanKaries: gsTumpatanKariesSum / total,
    tumpatanTanpaKaries: gsTumpatanTanpaKariesSum / total,
    dicabutSebabLain: gsDicabutSebabLainSum / total,
    fissureSealant: gsFissureSum / total,
    protesaCekat: gsProtesaSum / total,
    tidakTumbuh: gsTidakTumbuhSum / total,
    lainLain: gsLainSum / total,
  };

  // Calculate Averages for Gigi Tetap
  stats.gigiTetapAvg = {
    sehat: gtSehatSum / total,
    karies: gtKariesSum / total,
    dicabutKaries: gtDicabutKariesSum / total,
    tumpatanKaries: gtTumpatanKariesSum / total,
    tumpatanTanpaKaries: gtTumpatanTanpaKariesSum / total,
    dicabutSebabLain: gtDicabutSebabLainSum / total,
    fissureSealant: gtFissureSum / total,
    protesaCekat: gtProtesaSum / total,
    tidakTumbuh: gtTidakTumbuhSum / total,
    lainLain: gtLainSum / total,
  };

  // Indices Averages
  stats.indexAvg = {
    d: stats.gigiSulungAvg.karies,
    e: stats.gigiSulungAvg.dicabutKaries,
    f: stats.gigiSulungAvg.tumpatanTanpaKaries,
    deft: stats.gigiSulungAvg.karies + stats.gigiSulungAvg.dicabutKaries + stats.gigiSulungAvg.tumpatanTanpaKaries,
    D: stats.gigiTetapAvg.karies,
    M: stats.gigiTetapAvg.dicabutKaries,
    F: stats.gigiTetapAvg.tumpatanTanpaKaries,
    dmft: stats.gigiTetapAvg.karies + stats.gigiTetapAvg.dicabutKaries + stats.gigiTetapAvg.tumpatanTanpaKaries,
  };

  // Prevalence
  stats.prevalence = {
    hasCariesCount,
    hasCariesPct: hasCariesCount / total,
    cariesFreeCount,
    cariesFreePct: cariesFreeCount / total,
  };

  // OHI-S
  const effectiveOhisCount = ohisCount || total;
  stats.ohisStats = {
    meanDis: sumDis / effectiveOhisCount,
    meanCis: sumCis / effectiveOhisCount,
    meanOhis: sumOhis / effectiveOhisCount,
    baikCount,
    baikPct: baikCount / effectiveOhisCount,
    sedangCount,
    sedangPct: sedangCount / effectiveOhisCount,
    burukCount,
    burukPct: burukCount / effectiveOhisCount,
  };

  // Mukosa Percentages
  stats.mukosaPct = {
    gusiBerdarah: gusiBerdarahCount / total,
    lesiMukosaOral: lesiMukosaCount / total,
  };

  // Tindak Lanjut Percentages
  stats.tindakLanjutPct = {
    perluPerawatanSegera: rwtSegeraCount / total,
    perluPerawatanTidakSegera: rwtTidakSegeraCount / total,
    perluDirujuk: rwtRujukCount / total,
    dirujukKePuskesmas: rujPuskesmasCount / total,
    dirujukKeRSUmum: rujRSUmumCount / total,
    dirujukKeRSGM: rujRSGMCount / total,
    dirujukKeKlinikPratama: rujPratamaCount / total,
    dirujukKeKlinikUtama: rujUtamaCount / total,
  };

  return stats;
}

// 2. Export to Excel
export function exportToExcel(respondents: RespondentData[], sessionName: string) {
  const stats = calculateSurveyStats(respondents);
  
  // Tab 1: Data Responden
  const respondentRows = respondents.map((r, index) => ({
    'No': index + 1,
    'Nama': r.nama || 'Anonim',
    'Tanggal Input': r.tanggalInput,
    'Jenis Kelamin': r.jenisKelamin,
    'Umur (Tahun)': r.umur,
    'Kelompok Umur': r.kelompokUmur === '5-10' ? '5-10 Tahun' : r.kelompokUmur === '10-18' ? '10-18 Tahun' : r.kelompokUmur === '18-60' ? '18-60 Tahun' : '60+ Tahun',
    'Pendidikan terakhir': r.pendidikan || '-',
    'Pekerjaan': r.pekerjaan || '-',
    
    // Gigi Sulung (gs)
    'G.Sulung Sehat': r.gigiSulung.sehat,
    'G.Sulung Karies (d)': r.gigiSulung.karies,
    'G.Sulung Dicabut Karies (e)': r.gigiSulung.dicabutKaries,
    'G.Sulung Tumpatan (f)': r.gigiSulung.tumpatanTanpaKaries,
    'def-t': r.deft,
    
    // Gigi Tetap (gt)
    'G.Tetap Sehat': r.gigiTetap.sehat,
    'G.Tetap Karies (D)': r.gigiTetap.karies,
    'G.Tetap Dicabut Karies (M)': r.gigiTetap.dicabutKaries,
    'G.Tetap Tumpatan (F)': r.gigiTetap.tumpatanTanpaKaries,
    'DMF-T': r.dmft,
    
    // Mukosa
    'Gusi Berdarah': r.mukosa.gusiBerdarah ? 'Ya' : 'Tidak',
    'Lesi Mukosa Oral': r.mukosa.lesiMukosaOral ? 'Ya' : 'Tidak',
    
    // RTL
    'Perlu Perawatan Segera': r.tindakLanjut.perluPerawatanSegera ? 'Ya' : 'Tidak',
    'Perlu Perawatan Tidak Segera': r.tindakLanjut.perluPerawatanTidakSegera ? 'Ya' : 'Tidak',
    'Perlu Dirujuk': r.tindakLanjut.perluDirujuk ? 'Ya' : 'Tidak',
    'Dirujuk Ke': formatReferralTarget(r.tindakLanjut.dirujukKe),
  }));

  const wb = XLSX.utils.book_new();
  const wsRespondents = XLSX.utils.json_to_sheet(respondentRows);
  XLSX.utils.book_append_sheet(wb, wsRespondents, 'Data Responden');

  // Tab 2: Laporan Ringkasan (Averages & Breakdowns)
  const summaryData = [
    ['RINGKASAN SURVEY KESEHATAN GIGI DAN MULUT'],
    ['Sesi:', sessionName],
    ['Tanggal Ekspor:', new Date().toLocaleDateString('id-ID')],
    ['Jumlah Responden:', stats.totalRespondents],
    [],
    ['KARAKTERISTIK RESPONDEN'],
    ['Kategori', 'Variabel', 'Jumlah', 'Persentase'],
    
    // Gender Breakdown
    ['Jenis Kelamin', 'Laki-laki', stats.genderBreakdown['Laki-laki'], stats.genderFilledCount ? `${((stats.genderBreakdown['Laki-laki'] / stats.genderFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    ['Jenis Kelamin', 'Perempuan', stats.genderBreakdown['Perempuan'], stats.genderFilledCount ? `${((stats.genderBreakdown['Perempuan'] / stats.genderFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    
    // Age Group Breakdown
    ['Kelompok Umur', '5-10 tahun (anak-anak)', stats.ageGroupBreakdown['5-10'], stats.ageGroupFilledCount ? `${((stats.ageGroupBreakdown['5-10'] / stats.ageGroupFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    ['Kelompok Umur', '10-18 tahun (remaja)', stats.ageGroupBreakdown['10-18'], stats.ageGroupFilledCount ? `${((stats.ageGroupBreakdown['10-18'] / stats.ageGroupFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    ['Kelompok Umur', '18-60 tahun (produktif)', stats.ageGroupBreakdown['18-60'], stats.ageGroupFilledCount ? `${((stats.ageGroupBreakdown['18-60'] / stats.ageGroupFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    ['Kelompok Umur', '60 tahun ke atas (lansia)', stats.ageGroupBreakdown['60+'], stats.ageGroupFilledCount ? `${((stats.ageGroupBreakdown['60+'] / stats.ageGroupFilledCount) * 100).toFixed(2)}%` : '0.00%'],
    
    [],
    ['RATA-RATA KEADAAN GIGI SULUNG'],
    ['Parameter', 'Rata-Rata'],
    ['Sehat', stats.gigiSulungAvg.sehat.toFixed(2)],
    ['Gigi Berlubang/Karies (d)', stats.gigiSulungAvg.karies.toFixed(2)],
    ['Gigi dicabut karena karies (e)', stats.gigiSulungAvg.dicabutKaries.toFixed(2)],
    ['Tumpatan dengan karies', stats.gigiSulungAvg.tumpatanKaries.toFixed(2)],
    ['Tumpatan tanpa karies (f)', stats.gigiSulungAvg.tumpatanTanpaKaries.toFixed(2)],
    ['Gigi dicabut karena sebab lain', stats.gigiSulungAvg.dicabutSebabLain.toFixed(2)],
    ['Fissure Sealant', stats.gigiSulungAvg.fissureSealant.toFixed(2)],
    ['Protesa cekat/mahkota cekat/implan/veneer', stats.gigiSulungAvg.protesaCekat.toFixed(2)],
    ['Gigi tidak tumbuh', stats.gigiSulungAvg.tidakTumbuh.toFixed(2)],
    ['Lain-lain', stats.gigiSulungAvg.lainLain.toFixed(2)],
    ['Indeks def-t (d+e+f)', stats.indexAvg.deft.toFixed(2)],

    [],
    ['RATA-RATA KEADAAN GIGI TETAP'],
    ['Parameter', 'Rata-Rata'],
    ['Sehat', stats.gigiTetapAvg.sehat.toFixed(2)],
    ['Gigi Berlubang/Karies (D)', stats.gigiTetapAvg.karies.toFixed(2)],
    ['Gigi dicabut karena karies (M)', stats.gigiTetapAvg.dicabutKaries.toFixed(2)],
    ['Tumpatan dengan karies', stats.gigiTetapAvg.tumpatanKaries.toFixed(2)],
    ['Tumpatan tanpa karies (F)', stats.gigiTetapAvg.tumpatanTanpaKaries.toFixed(2)],
    ['Gigi dicabut karena sebab lain', stats.gigiTetapAvg.dicabutSebabLain.toFixed(2)],
    ['Fissure Sealant', stats.gigiTetapAvg.fissureSealant.toFixed(2)],
    ['Protesa cekat/mahkota cekat/implan/veneer', stats.gigiTetapAvg.protesaCekat.toFixed(2)],
    ['Gigi tidak tumbuh', stats.gigiTetapAvg.tidakTumbuh.toFixed(2)],
    ['Lain-lain', stats.gigiTetapAvg.lainLain.toFixed(2)],
    ['Indeks DMF-T (D+M+F)', stats.indexAvg.dmft.toFixed(2)],

    [],
    ['KEADAAN MUKOSA'],
    ['Kondisi', 'Persentase'],
    ['Gusi berdarah', `${(stats.mukosaPct.gusiBerdarah * 100).toFixed(2)}%`],
    ['Lesi Mukosa Oral', `${(stats.mukosaPct.lesiMukosaOral * 100).toFixed(2)}%`],

    [],
    ['RENCANA TINDAK LANJUT (RTL)'],
    ['Tindakan', 'Persentase'],
    ['Perlu perawatan segera', `${(stats.tindakLanjutPct.perluPerawatanSegera * 100).toFixed(2)}%`],
    ['Perlu perawatan tidak segera', `${(stats.tindakLanjutPct.perluPerawatanTidakSegera * 100).toFixed(2)}%`],
    ['Perlu dirujuk', `${(stats.tindakLanjutPct.perluDirujuk * 100).toFixed(2)}%`],
    ['Dirujuk ke puskesmas', `${(stats.tindakLanjutPct.dirujukKePuskesmas * 100).toFixed(2)}%`],
    ['Dirujuk ke RS Umum', `${(stats.tindakLanjutPct.dirujukKeRSUmum * 100).toFixed(2)}%`],
    ['Dirujuk ke RSGM/RSKGM', `${(stats.tindakLanjutPct.dirujukKeRSGM * 100).toFixed(2)}%`],
    ['Dirujuk ke Klinik Pratama', `${(stats.tindakLanjutPct.dirujukKeKlinikPratama * 100).toFixed(2)}%`],
    ['Dirujuk ke Klinik Utama', `${(stats.tindakLanjutPct.dirujukKeKlinikUtama * 100).toFixed(2)}%`],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Laporan');

  // Trigger browser download
  const safeSessionName = (typeof sessionName === 'string' && sessionName.trim()) ? sessionName.trim() : 'Survei_Kesehatan_Gigi';
  const cleanName = safeSessionName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  XLSX.writeFile(wb, `survey_gigi_dan_mulut_${cleanName}.xlsx`);
}

// 3. Export to PDF (Professional 2-Page Descriptive Analysis Report)
export function exportToPdf(respondents: RespondentData[] = [], sessionName: string = 'Survei Kesehatan Gigi') {
  try {
    const safeSessionName = (typeof sessionName === 'string' && sessionName.trim()) ? sessionName.trim() : 'Survei Kesehatan Gigi';
    const safeRespondents = Array.isArray(respondents) ? respondents : [];
    const stats = calculateSurveyStats(safeRespondents);
    const doc = new jsPDF();
    
    // Color Palette Constants matching App Theme (Slate Navy + Rose + Emerald)
    const NAVY = [15, 23, 42] as const;        // #0F172A Slate 900
    const SLATE = [30, 41, 59] as const;       // #1E293B Slate 800
    const ROSE = [225, 29, 72] as const;       // #E11D48 Rose 600
    const LIGHT_BG = [248, 250, 252] as const;  // #F8FAFC Slate 50
    const SECTION_BG = [241, 245, 249] as const;// #F1F5F9 Slate 100
    const TEXT_DARK = [15, 23, 42] as const;    // #0F172A
    const TEXT_MUTED = [71, 85, 105] as const;  // #475569 Slate 600

    // Helper for Section Headers
    const drawSectionHeader = (title: string, yPos: number) => {
      doc.setFillColor(...SECTION_BG);
      doc.rect(14, yPos - 5, 182, 7.5, 'F');
      doc.setFillColor(...ROSE);
      doc.rect(14, yPos - 5, 2.5, 7.5, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...TEXT_DARK);
      doc.text(title, 19, yPos);
      return yPos + 8.5;
    };

    // Helper for Footer
    const drawPageFooter = (pageNum: number, totalPages: number) => {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.4);
      doc.line(14, 283, 196, 283);
      
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text('DentaSync Pro — Sistem Informasi Survei Kesehatan Gigi & Mulut', 14, 288);
      doc.text(`Halaman ${pageNum} dari ${totalPages}`, 196, 288, { align: 'right' });
    };

    // ==================== PAGE 1 ====================
    const instansi = getInstansiConfig();

    // Header Banner Box with Institution Letterhead Logo
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, 210, 38, 'F');
    doc.setFillColor(...ROSE);
    doc.rect(0, 36, 210, 2, 'F');
    
    // Institution emblem / logo box
    doc.setFillColor(255, 255, 255);
    doc.rect(14, 7, 24, 24, 'F');
    doc.setFillColor(...ROSE);
    doc.rect(16, 9, 20, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('DS', 26, 23, { align: 'center' });

    // Letterhead Title & Institution
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.setFont('Helvetica', 'bold');
    doc.text('LAPORAN HASIL ANALISIS DESKRIPTIF KESEHATAN GIGI', 44, 14);
    
    doc.setFontSize(8);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(226, 232, 240);
    const instansiNameFormatted = instansi.nama.length > 50 ? `${instansi.nama.substring(0, 48)}...` : instansi.nama.toUpperCase();
    doc.text(`${instansiNameFormatted} — ${instansi.alamat}`, 44, 20);
    doc.text(`Sesi: ${safeSessionName}  |  Tanggal: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}  |  Total: ${stats.totalRespondents} Responden`, 44, 26);
    doc.text(`Penanggung Jawab: ${instansi.kepala} (${instansi.nip})`, 44, 31);
    
    let y = 46;

    // I. KARAKTERISTIK DEMOGRAFI RESPONDEN
    y = drawSectionHeader('I. KARAKTERISTIK DEMOGRAFI RESPONDEN', y);
    
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);

    const totalFilledAge = stats.ageGroupFilledCount || stats.totalRespondents || 1;
    const totalFilledGender = stats.genderFilledCount || stats.totalRespondents || 1;
    const totalFilledEdu = stats.pendidikanFilledCount || stats.totalRespondents || 1;

    // Column positions carefully spaced across 182mm (x=14 to x=196)
    const c1 = 14, c2 = 55, c3 = 96, c4 = 144;

    // Header sub-labels
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text('Kelompok Umur', c1, y);
    doc.text('Jenis Kelamin', c2, y);
    doc.text('Pendidikan Terakhir', c3, y);
    doc.text('Pekerjaan Responden', c4, y);

    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);

    // Rows for Demographics
    const ageItems = [
      `Anak (5-10th): ${stats.ageGroupBreakdown['5-10'] || 0} (${((stats.ageGroupBreakdown['5-10'] || 0) / totalFilledAge * 100).toFixed(1)}%)`,
      `Remaja (10-18th): ${stats.ageGroupBreakdown['10-18'] || 0} (${((stats.ageGroupBreakdown['10-18'] || 0) / totalFilledAge * 100).toFixed(1)}%)`,
      `Produktif (18-60th): ${stats.ageGroupBreakdown['18-60'] || 0} (${((stats.ageGroupBreakdown['18-60'] || 0) / totalFilledAge * 100).toFixed(1)}%)`,
      `Lansia (60th+): ${stats.ageGroupBreakdown['60+'] || 0} (${((stats.ageGroupBreakdown['60+'] || 0) / totalFilledAge * 100).toFixed(1)}%)`,
    ];

    const genderItems = [
      `Laki-laki: ${stats.genderBreakdown['Laki-laki'] || 0} (${((stats.genderBreakdown['Laki-laki'] || 0) / totalFilledGender * 100).toFixed(1)}%)`,
      `Perempuan: ${stats.genderBreakdown['Perempuan'] || 0} (${((stats.genderBreakdown['Perempuan'] || 0) / totalFilledGender * 100).toFixed(1)}%)`,
    ];

    const eduSorted = Object.entries(stats.pendidikanBreakdown)
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    if (eduSorted.length === 0) eduSorted.push(['Umum/Lainnya', stats.totalRespondents]);

    const jobSorted = Object.entries(stats.pekerjaanBreakdown)
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
    if (jobSorted.length === 0) jobSorted.push(['Umum', stats.totalRespondents]);

    const maxDemoRows = Math.max(ageItems.length, genderItems.length, Math.min(4, eduSorted.length), Math.min(4, jobSorted.length));

    for (let i = 0; i < maxDemoRows; i++) {
      const rowY = y + 4.5 + (i * 4.2);
      if (ageItems[i]) doc.text(ageItems[i], c1, rowY);
      if (genderItems[i]) doc.text(genderItems[i], c2, rowY);
      if (eduSorted[i]) {
        const pct = ((eduSorted[i][1] / totalFilledEdu) * 100).toFixed(1);
        const label = eduSorted[i][0].length > 15 ? `${eduSorted[i][0].substring(0, 14)}..` : eduSorted[i][0];
        doc.text(`${i + 1}. ${label}: ${eduSorted[i][1]} (${pct}%)`, c3, rowY);
      }
      if (jobSorted[i]) {
        const totalJob = stats.pekerjaanFilledCount || stats.totalRespondents || 1;
        const pct = ((jobSorted[i][1] / totalJob) * 100).toFixed(1);
        const cleanJobLabel = formatPekerjaan(jobSorted[i][0]);
        const label = cleanJobLabel.length > 17 ? `${cleanJobLabel.substring(0, 16)}..` : cleanJobLabel;
        doc.text(`${i + 1}. ${label}: ${jobSorted[i][1]} (${pct}%)`, c4, rowY);
      }
    }

    y += 5 + (maxDemoRows * 4.2) + 3;

    // II. ANALISIS KEADAAN GIGI (RATA-RATA PER RESPONDEN)
    y = drawSectionHeader('II. ANALISIS KEADAAN GIGI (RATA-RATA PER RESPONDEN)', y);

    // Table Header Box
    doc.setFillColor(...SLATE);
    doc.rect(14, y - 4, 182, 6, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('Parameter Keadaan Gigi', 18, y + 0.2);
    doc.text('Gigi Sulung (d/e/f)', 135, y + 0.2, { align: 'right' });
    doc.text('Gigi Tetap (D/M/F)', 185, y + 0.2, { align: 'right' });

    y += 6.5;
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);

    const toothRows = [
      { label: 'Sehat', sulung: stats.gigiSulungAvg.sehat, tetap: stats.gigiTetapAvg.sehat },
      { label: 'Gigi Berlubang / Karies (d / D)', sulung: stats.gigiSulungAvg.karies, tetap: stats.gigiTetapAvg.karies },
      { label: 'Gigi Dicabut karena karies (e / M)', sulung: stats.gigiSulungAvg.dicabutKaries, tetap: stats.gigiTetapAvg.dicabutKaries },
      { label: 'Tumpatan dengan karies', sulung: stats.gigiSulungAvg.tumpatanKaries, tetap: stats.gigiTetapAvg.tumpatanKaries },
      { label: 'Tumpatan tanpa karies (f / F)', sulung: stats.gigiSulungAvg.tumpatanTanpaKaries, tetap: stats.gigiTetapAvg.tumpatanTanpaKaries },
      { label: 'Fissure Sealant', sulung: stats.gigiSulungAvg.fissureSealant, tetap: stats.gigiTetapAvg.fissureSealant },
      { label: 'Protesa Cekat / Implan', sulung: stats.gigiSulungAvg.protesaCekat, tetap: stats.gigiTetapAvg.protesaCekat },
      { label: 'Gigi Tidak Tumbuh', sulung: stats.gigiSulungAvg.tidakTumbuh, tetap: stats.gigiTetapAvg.tidakTumbuh },
    ];

    toothRows.forEach((row, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(...LIGHT_BG);
        doc.rect(14, y - 3.2, 182, 4.6, 'F');
      }
      doc.text(row.label, 18, y);
      doc.text((row.sulung || 0).toFixed(2), 135, y, { align: 'right' });
      doc.text((row.tetap || 0).toFixed(2), 185, y, { align: 'right' });
      y += 4.6;
    });

    y += 3;

    // III. INDEKS PENGALAMAN KARIES (WHO CRITERIA)
    y = drawSectionHeader('III. INDEKS PENGALAMAN KARIES (STANDAR WHO)', y);

    // Box 1: Gigi Sulung (def-t)
    doc.setFillColor(...LIGHT_BG);
    doc.rect(14, y - 3, 88, 21, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y - 3, 88, 21, 'S');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...ROSE);
    doc.text('Indeks def-t (Gigi Sulung)', 18, y + 1.5);

    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text((stats.indexAvg.deft || 0).toFixed(2), 18, y + 8);

    doc.setFontSize(7.5);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`d = ${(stats.indexAvg.d || 0).toFixed(2)} | e = ${(stats.indexAvg.e || 0).toFixed(2)} | f = ${(stats.indexAvg.f || 0).toFixed(2)}`, 18, y + 12.5);

    let deftCategory = 'Sangat Rendah (< 1.2)';
    if (stats.indexAvg.deft >= 1.2 && stats.indexAvg.deft < 2.7) deftCategory = 'Rendah (1.2 - 2.6)';
    else if (stats.indexAvg.deft >= 2.7 && stats.indexAvg.deft < 4.5) deftCategory = 'Sedang (2.7 - 4.4)';
    else if (stats.indexAvg.deft >= 4.5 && stats.indexAvg.deft < 6.6) deftCategory = 'Tinggi (4.5 - 6.5)';
    else if (stats.indexAvg.deft >= 6.6) deftCategory = 'Sangat Tinggi (≥ 6.6)';

    doc.setFont('Helvetica', 'bold');
    doc.text(`Kategori: ${deftCategory}`, 18, y + 16.5);

    // Box 2: Gigi Tetap (DMF-T)
    doc.setFillColor(...LIGHT_BG);
    doc.rect(108, y - 3, 88, 21, 'F');
    doc.rect(108, y - 3, 88, 21, 'S');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...ROSE);
    doc.text('Indeks DMF-T (Gigi Tetap)', 112, y + 1.5);

    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text((stats.indexAvg.dmft || 0).toFixed(2), 112, y + 8);

    doc.setFontSize(7.5);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`D = ${(stats.indexAvg.D || 0).toFixed(2)} | M = ${(stats.indexAvg.M || 0).toFixed(2)} | F = ${(stats.indexAvg.F || 0).toFixed(2)}`, 112, y + 12.5);

    let dmftCategory = 'Sangat Rendah (< 1.2)';
    if (stats.indexAvg.dmft >= 1.2 && stats.indexAvg.dmft < 2.7) dmftCategory = 'Rendah (1.2 - 2.6)';
    else if (stats.indexAvg.dmft >= 2.7 && stats.indexAvg.dmft < 4.5) dmftCategory = 'Sedang (2.7 - 4.4)';
    else if (stats.indexAvg.dmft >= 4.5 && stats.indexAvg.dmft < 6.6) dmftCategory = 'Tinggi (4.5 - 6.5)';
    else if (stats.indexAvg.dmft >= 6.6) dmftCategory = 'Sangat Tinggi (≥ 6.6)';

    doc.setFont('Helvetica', 'bold');
    doc.text(`Kategori: ${dmftCategory}`, 112, y + 16.5);

    y += 22;

    // Prevalensi Summary Box
    doc.setFillColor(254, 242, 242);
    doc.rect(14, y, 182, 7.5, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...ROSE);
    doc.text('Prevalensi Karies Populasional:', 18, y + 4.8);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);
    doc.text(`Karies Aktif (d+D > 0): ${stats.prevalence.hasCariesCount} orang (${((stats.prevalence.hasCariesPct || 0) * 100).toFixed(1)}%)   |   Bebas Karies (Caries Free): ${stats.prevalence.cariesFreeCount} orang (${((stats.prevalence.cariesFreePct || 0) * 100).toFixed(1)}%)`, 66, y + 4.8);

    drawPageFooter(1, 2);

    // ==================== PAGE 2 ====================
    doc.addPage();

    // Header Banner Page 2
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, 210, 20, 'F');
    doc.setFillColor(...ROSE);
    doc.rect(0, 18, 210, 2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10.5);
    doc.setFont('Helvetica', 'bold');
    doc.text('LAPORAN HASIL ANALISIS DESKRIPTIF KESEHATAN GIGI (Lanjutan)', 14, 12);

    y = 28;

    // IV. KEADAAN MUKOSA ORAL, GUSI & INDEKS KEBERSIHAN MULUT (OHI-S)
    y = drawSectionHeader('IV. MUKOSA ORAL, GUSI & INDEKS KEBERSIHAN MULUT (OHI-S)', y);

    doc.setFontSize(8);

    // OHI-S Card
    doc.setFillColor(...LIGHT_BG);
    doc.rect(14, y - 3, 182, 19, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y - 3, 182, 19, 'S');

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...ROSE);
    doc.text('Rata-Rata Indeks Kebersihan Mulut (OHI-S):', 18, y + 2);
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text((stats.ohisStats.meanOhis || 0).toFixed(2), 82, y + 2);

    doc.setFontSize(7.5);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`(Debris Index / DI-S = ${(stats.ohisStats.meanDis || 0).toFixed(2)}  |  Calculus Index / CI-S = ${(stats.ohisStats.meanCis || 0).toFixed(2)})`, 96, y + 2);

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.setFontSize(8);
    doc.text('Distribusi Kebersihan Mulut:', 18, y + 9.5);
    doc.setFont('Helvetica', 'normal');
    doc.text(`• Baik (0.0 - 1.2): ${stats.ohisStats.baikCount} org (${((stats.ohisStats.baikPct || 0) * 100).toFixed(1)}%)`, 62, y + 9.5);
    doc.text(`• Sedang (1.3 - 3.0): ${stats.ohisStats.sedangCount} org (${((stats.ohisStats.sedangPct || 0) * 100).toFixed(1)}%)`, 104, y + 9.5);
    doc.text(`• Buruk (3.1 - 6.0): ${stats.ohisStats.burukCount} org (${((stats.ohisStats.burukPct || 0) * 100).toFixed(1)}%)`, 148, y + 9.5);

    y += 20;

    // Mukosa & Gusi Row
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);
    doc.text(`• Persentase Gusi Berdarah (Bleeding on Probing): ${((stats.mukosaPct.gusiBerdarah || 0) * 100).toFixed(2)}%`, 18, y);
    doc.text(`• Persentase Lesi Mukosa Oral (Oral Mucosal Lesion): ${((stats.mukosaPct.lesiMukosaOral || 0) * 100).toFixed(2)}%`, 112, y);

    y += 9;

    // V. RENCANA TINDAK LANJUT & SISTEM RUJUKAN
    y = drawSectionHeader('V. RENCANA TINDAK LANJUT & SISTEM RUJUKAN', y);

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text('A. Kebutuhan Perawatan Gigi:', 18, y);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`• Perlu Perawatan Segera: ${((stats.tindakLanjutPct.perluPerawatanSegera || 0) * 100).toFixed(1)}%`, 18, y + 4.5);
    doc.text(`• Perlu Perawatan Tidak Segera: ${((stats.tindakLanjutPct.perluPerawatanTidakSegera || 0) * 100).toFixed(1)}%`, 18, y + 9);
    doc.text(`• Memerlukan Rujukan Lanjutan: ${((stats.tindakLanjutPct.perluDirujuk || 0) * 100).toFixed(1)}%`, 18, y + 13.5);

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text('B. Distribusi Tujuan Rujukan:', 110, y);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`• Puskesmas: ${((stats.tindakLanjutPct.dirujukKePuskesmas || 0) * 100).toFixed(1)}%`, 110, y + 4.5);
    doc.text(`• RS Umum: ${((stats.tindakLanjutPct.dirujukKeRSUmum || 0) * 100).toFixed(1)}%`, 110, y + 9);
    doc.text(`• RSGM / RSKGM: ${((stats.tindakLanjutPct.dirujukKeRSGM || 0) * 100).toFixed(1)}%`, 110, y + 13.5);
    doc.text(`• Klinik Pratama: ${((stats.tindakLanjutPct.dirujukKeKlinikPratama || 0) * 100).toFixed(1)}%`, 110, y + 18);
    doc.text(`• Klinik Utama: ${((stats.tindakLanjutPct.dirujukKeKlinikUtama || 0) * 100).toFixed(1)}%`, 110, y + 22.5);

    y += 28;

    // VI. REKOMENDASI & PENGESAHAN
    y = drawSectionHeader('VI. REKOMENDASI KLINIS & LEMBAR PENGESAHAN', y);

    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text('Rekomendasi Program Kesehatan Gigi:', 18, y);

    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    const rec1 = `1. Edukasi & Pengawasan Kebersihan Mulut: Tingkatkan sikat gigi massal dan demonstrasi teknik sikat gigi yang tepat bagi populasi dengan OHI-S sedang/buruk (${(((stats.ohisStats.sedangPct || 0) + (stats.ohisStats.burukPct || 0)) * 100).toFixed(1)}%).`;
    const rec2 = `2. Pelayanan Intervensi Dini & Penambalan: Lakukan tumpatan/fissure sealant pada ${((stats.prevalence.hasCariesPct || 0) * 100).toFixed(1)}% responden dengan karies aktif sebelum keparahan meningkat.`;
    const rec3 = `3. Pemantauan Periodik & Rujukan: Jadwalkan pemeriksaan berkala 6 bulan sekali dan fasilitasi rujukan bagi ${((stats.tindakLanjutPct.perluDirujuk || 0) * 100).toFixed(1)}% responden yang butuh faskes lanjutan.`;

    const lines1 = doc.splitTextToSize(rec1, 176);
    const lines2 = doc.splitTextToSize(rec2, 176);
    const lines3 = doc.splitTextToSize(rec3, 176);

    doc.text(lines1, 18, y + 4.5);
    y += lines1.length * 3.8 + 3.5;
    doc.text(lines2, 18, y);
    y += lines2.length * 3.8 + 3.5;
    doc.text(lines3, 18, y);
    y += lines3.length * 3.8 + 8;

    // Ensure signature block starts safely above footer (max y = 242)
    if (y > 242) {
      y = 242;
    }

    // Signature Block
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);

    const sigColLeft = 22;
    const sigColRight = 125;

    doc.text('Mengetahui,', sigColLeft, y);
    doc.text('Pemeriksa / Koordinator Survei', sigColLeft, y + 4);
    doc.setFont('Helvetica', 'bold');
    const surveyorName = formatSurveyorName(safeRespondents.length > 0 ? safeRespondents[0]?.createdBy : undefined);
    doc.text(surveyorName, sigColLeft, y + 20);
    doc.setFont('Helvetica', 'normal');
    doc.text('SIP / NIP Terapis Gigi', sigColLeft, y + 24.5);

    doc.text('Disetujui oleh,', sigColRight, y);
    doc.text(`Kepala ${instansi.nama.length > 30 ? instansi.nama.substring(0, 28) + '..' : instansi.nama}`, sigColRight, y + 4);
    doc.setFont('Helvetica', 'bold');
    doc.text(instansi.kepala, sigColRight, y + 20);
    doc.setFont('Helvetica', 'normal');
    doc.text(instansi.nip, sigColRight, y + 24.5);

    drawPageFooter(2, 2);

    // Trigger browser download with requested filename format: laporan_hasil_analisis_deskriptif
    const cleanName = safeSessionName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    doc.save(`laporan_hasil_analisis_deskriptif_${cleanName}.pdf`);
  } catch (err: any) {
    console.error('Gagal mengekspor PDF:', err);
    alert('Gagal mengunduh Laporan PDF: ' + (err.message || 'Terjadi kesalahan sistem'));
  }
}

// 4. Export Individual Patient Referral PDF (Surat Rujukan Pasien)
export function exportReferralPdf(respondent: RespondentData) {
  const instansi = getInstansiConfig();
  const doc = new jsPDF();

  const NAVY = [15, 23, 42] as const;
  const ROSE = [225, 29, 72] as const;
  const TEXT_DARK = [15, 23, 42] as const;
  const TEXT_MUTED = [71, 85, 105] as const;

  // Header / Kop Surat
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(instansi.nama.toUpperCase(), 105, 18, { align: 'center' });

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`${instansi.alamat} | Telp: ${instansi.telepon}`, 105, 24, { align: 'center' });

  // Double Line Separator
  doc.setLineWidth(1);
  doc.setDrawColor(...ROSE);
  doc.line(14, 28, 196, 28);
  doc.setLineWidth(0.3);
  doc.setDrawColor(203, 213, 225);
  doc.line(14, 29.5, 196, 29.5);

  // Title
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text('SURAT RUJUKAN PASIEN KESEHATAN GIGI & MULUT', 105, 39, { align: 'center' });

  const refNo = `RUJ/${new Date().getFullYear()}/${(respondent.id || '001').substring(0, 6).toUpperCase()}`;
  doc.setFontSize(8.5);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`Nomor: ${refNo}   |   Tanggal: ${respondent.tanggalInput || new Date().toISOString().slice(0, 10)}`, 105, 45, { align: 'center' });

  let y = 56;

  // Faskes Tujuan Box
  doc.setFillColor(248, 250, 252);
  doc.rect(14, y, 182, 14, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.rect(14, y, 182, 14, 'S');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_DARK);
  doc.text('Kepada Yth.', 18, y + 5);
  doc.text(`Dokter Gigi / Tim Spesialis Kesehatan Gigi di ${formatReferralTarget(respondent.tindakLanjut.dirujukKe)}`, 18, y + 10);

  y += 20;

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_DARK);
  doc.text('Dengan hormat, mohon pemeriksaan dan penanganan spesialis lebih lanjut terhadap pasien berikut:', 14, y);

  y += 7;

  // Patient Identity Table
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 28, 'F');
  doc.rect(14, y, 182, 28, 'S');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  
  doc.text('Nama Lengkap Pasien', 18, y + 6);
  doc.text(':', 62, y + 6);
  doc.text(respondent.nama, 66, y + 6);

  doc.text('Umur / Jenis Kelamin', 18, y + 12);
  doc.text(':', 62, y + 12);
  doc.text(`${respondent.umur} Tahun  /  ${respondent.jenisKelamin}`, 66, y + 12);

  doc.text('Pendidikan / Pekerjaan', 18, y + 18);
  doc.text(':', 62, y + 18);
  doc.text(`${respondent.pendidikan || '-'}  /  ${respondent.pekerjaan || '-'}`, 66, y + 18);

  doc.text('Alamat Tempat Tinggal', 18, y + 24);
  doc.text(':', 62, y + 24);
  doc.text(respondent.alamat || 'Wilayah Survei Lapangan', 66, y + 24);

  y += 34;

  // Clinical Examination Findings Box
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...ROSE);
  doc.text('HASIL PEMERIKSAAN KLINIS SEMENTARA:', 14, y);

  y += 5;

  doc.setFillColor(255, 255, 255);
  doc.rect(14, y, 182, 48, 'S');

  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);

  doc.text('• Indeks Gigi Sulung (def-t)', 18, y + 6);
  doc.text(`: ${respondent.deft} (d: ${respondent.gigiSulung.karies}, e: ${respondent.gigiSulung.dicabutKaries}, f: ${respondent.gigiSulung.tumpatanTanpaKaries})`, 75, y + 6);

  doc.text('• Indeks Gigi Tetap (DMF-T)', 18, y + 12);
  doc.text(`: ${respondent.dmft} (D: ${respondent.gigiTetap.karies}, M: ${respondent.gigiTetap.dicabutKaries}, F: ${respondent.gigiTetap.tumpatanTanpaKaries})`, 75, y + 12);

  const ohisScore = respondent.ohis?.ohisScore?.toFixed(2) || 'Normal';
  const ohisKat = respondent.ohis?.kategori || 'Baik';
  doc.text('• Kebersihan Mulut (OHI-S)', 18, y + 18);
  doc.text(`: ${ohisScore} (Kategori ${ohisKat})`, 75, y + 18);

  const mukosaStr = [
    respondent.mukosa.gusiBerdarah ? 'Gusi Berdarah (BOP)' : null,
    respondent.mukosa.lesiMukosaOral ? 'Lesi Mukosa Oral' : null
  ].filter(Boolean).join(', ') || 'Normal';
  doc.text('• Kondisi Gusi & Mukosa', 18, y + 24);
  doc.text(`: ${mukosaStr}`, 75, y + 24);

  doc.text('• Diagnosis Utama', 18, y + 32);
  doc.setFont('Helvetica', 'bold');
  doc.text(`: ${respondent.diagnosis || 'Karies Dentin / Perlu Perawatan Spesialis'}`, 75, y + 32);

  doc.setFont('Helvetica', 'normal');
  doc.text('• Tindakan Diberikan', 18, y + 40);
  doc.text(`: ${respondent.tindakan || 'Pemeriksaan Klinis & Edukasi Kesehatan Gigi'}`, 75, y + 40);

  y += 54;

  // Reason for Referral
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_DARK);
  doc.text('Alasan Rujukan & Catatan Tambahan:', 14, y);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text('Pasien memerlukan perawatan kuratif/restoratif tingkat lanjut yang memerlukan fasilitas kesehatan rujukan.', 14, y + 5);

  y += 18;

  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(...TEXT_DARK);
  doc.text('Demikian surat rujukan ini dibuat untuk dipergunakan sebagaimana mestinya. Atas kerja samanya, kami ucapkan terima kasih.', 14, y);

  y += 22;

  // Signatures
  const surveyorName = respondent.consent?.examinerName || formatSurveyorName(respondent.createdBy);
  
  doc.text('Petugas / Terapis Pemeriksa,', 20, y);
  doc.text('Mengetahui, Kepala Instansi,', 130, y);

  doc.setFont('Helvetica', 'bold');
  doc.text(surveyorName, 20, y + 22);
  doc.setFont('Helvetica', 'normal');
  doc.text('SIP / NIP Terapis Gigi', 20, y + 26);

  doc.setFont('Helvetica', 'bold');
  doc.text(instansi.kepala, 130, y + 22);
  doc.setFont('Helvetica', 'normal');
  doc.text(instansi.nip, 130, y + 26);

  // Footer line
  doc.setLineWidth(0.3);
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 280, 196, 280);
  doc.setFontSize(7.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(`Dokumen Resmi Surat Rujukan DentaSync Pro | ID Pasien: ${respondent.id || '-'}`, 14, 285);

  doc.save(`Surat_Rujukan_${respondent.nama.replace(/[^a-z0-9]/gi, '_')}.pdf`);
}

// 5. Generate Indonesian Dentists' Survey Sample (100 Realistic Respondents)
export function generateMockRespondents(): RespondentData[] {
  return [...DUMMY_RESPONDENTS_100];
}

export interface BivariatePdfParams {
  testTitle: string;
  varXLabel: string;
  varYLabel: string;
  sampleSize: number;
  testStatLabel: string;
  testStatValue: string | number;
  pValFormatted: string;
  isSignificant: boolean;
  conclusionText: string;
  tableHeaders: string[];
  tableRows: (string | number)[][];
  sessionName?: string;
  currentUser?: { nama?: string; name?: string; role?: string } | null;
}

export function exportBivariatePdf(params: BivariatePdfParams) {
  try {
    const doc = new jsPDF();
    const instansi = getInstansiConfig();
    const safeSession = params.sessionName || 'Stan Pemeriksaan Gigi';

    // Color Palette
    const NAVY = [15, 23, 42] as const;
    const ROSE = [225, 29, 72] as const;
    const SECTION_BG = [241, 245, 249] as const;
    const TEXT_DARK = [15, 23, 42] as const;
    const TEXT_MUTED = [71, 85, 105] as const;
    const LIGHT_BG = [248, 250, 252] as const;

    // 1. Header Banner
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, 210, 36, 'F');
    doc.setFillColor(...ROSE);
    doc.rect(0, 34, 210, 2, 'F');

    // Logo Emblem
    doc.setFillColor(255, 255, 255);
    doc.rect(14, 6, 24, 24, 'F');
    doc.setFillColor(...ROSE);
    doc.rect(16, 8, 20, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('DS', 26, 21, { align: 'center' });

    // Header Text
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont('Helvetica', 'bold');
    doc.text('LAPORAN HASIL UJI BIOSTATISTIK', 42, 13);

    doc.setFontSize(8);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(226, 232, 240);
    const instansiNameFormatted = instansi.nama.length > 52 ? `${instansi.nama.substring(0, 50)}...` : instansi.nama.toUpperCase();
    doc.text(`${instansiNameFormatted} — ${instansi.alamat}`, 42, 19);
    doc.text(`Sesi: ${safeSession} | Tanggal Cetak: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 42, 25);

    let y = 44;

    // Helper for Section Header
    const drawSectionHeader = (title: string, yPos: number) => {
      doc.setFillColor(...SECTION_BG);
      doc.rect(14, yPos - 5, 182, 7, 'F');
      doc.setFillColor(...ROSE);
      doc.rect(14, yPos - 5, 2.5, 7, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...TEXT_DARK);
      doc.text(title, 19, yPos);
      return yPos + 7.5;
    };

    // SECTION I: RINGKASAN UJI BIOSTATISTIK
    y = drawSectionHeader('I. RINGKASAN & INDIKATOR UTAMA UJI BIOSTATISTIK', y);

    // Box Container
    doc.setFillColor(...LIGHT_BG);
    doc.rect(14, y - 3, 182, 38, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y - 3, 182, 38, 'S');

    doc.setFontSize(8.5);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);

    doc.setFont('Helvetica', 'bold');
    doc.text('Metode Uji Statistik', 18, y + 2);
    doc.setFont('Helvetica', 'normal');
    doc.text(`: ${params.testTitle}`, 65, y + 2);

    doc.setFont('Helvetica', 'bold');
    doc.text('Variabel Bebas (X)', 18, y + 8);
    doc.setFont('Helvetica', 'normal');
    doc.text(`: ${params.varXLabel}`, 65, y + 8);

    doc.setFont('Helvetica', 'bold');
    doc.text('Variabel Terikat (Y)', 18, y + 14);
    doc.setFont('Helvetica', 'normal');
    doc.text(`: ${params.varYLabel}`, 65, y + 14);

    doc.setFont('Helvetica', 'bold');
    doc.text('Jumlah Sampel (N)', 18, y + 20);
    doc.setFont('Helvetica', 'normal');
    doc.text(`: ${params.sampleSize} Responden Pasien`, 65, y + 20);

    doc.setFont('Helvetica', 'bold');
    doc.text(`Nilai ${params.testStatLabel} & p-value`, 18, y + 26);
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(params.isSignificant ? 225 : 71, params.isSignificant ? 29 : 85, params.isSignificant ? 72 : 105);
    doc.text(`: ${params.testStatLabel} = ${params.testStatValue} | ${params.pValFormatted}`, 65, y + 26);

    y += 42;

    // SECTION II: TABEL HASIL ANALISIS
    y = drawSectionHeader('II. TABEL HASIL ANALISIS & CROSSTABULASI', y);

    // Draw Table
    const colCount = Math.max(1, params.tableHeaders.length);
    const colWidth = 182 / colCount;
    
    // Header Row
    doc.setFillColor(...NAVY);
    doc.rect(14, y - 4, 182, 6.5, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    params.tableHeaders.forEach((h, idx) => {
      const align = idx === 0 ? 'left' : 'right';
      const xPos = idx === 0 ? 18 : 14 + (idx + 1) * colWidth - 4;
      doc.text(String(h), xPos, y + 0.5, { align });
    });

    y += 6.5;
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_DARK);

    params.tableRows.forEach((row, rowIdx) => {
      if (rowIdx % 2 === 1) {
        doc.setFillColor(...LIGHT_BG);
        doc.rect(14, y - 3.5, 182, 5, 'F');
      }
      row.forEach((cell, colIdx) => {
        const align = colIdx === 0 ? 'left' : 'right';
        const xPos = colIdx === 0 ? 18 : 14 + (colIdx + 1) * colWidth - 4;
        const cellStr = String(cell);
        doc.text(cellStr, xPos, y, { align });
      });
      y += 5;
    });

    y += 6;

    // SECTION III: KESIMPULAN & INTERPRETASI BIOSTATISTIK
    y = drawSectionHeader('III. INTERPRETASI BIOSTATISTIK & KEPUTUSAN HIPOTESIS', y);

    doc.setFillColor(...LIGHT_BG);
    doc.rect(14, y - 3, 182, 22, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y - 3, 182, 22, 'S');

    doc.setFontSize(8);
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text('Keputusan Uji Statistik (alpha = 0.05):', 18, y + 1.5);

    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(...TEXT_MUTED);
    const splitConclusion = doc.splitTextToSize(params.conclusionText, 172);
    doc.text(splitConclusion, 18, y + 6.5);

    y += 28;

    // SECTION IV: LEMBAR PENGESAHAN
    const examinerName = params.currentUser?.nama || params.currentUser?.name || 'Nazwa Azkia';
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_DARK);
    doc.setFont('Helvetica', 'normal');

    doc.text('Mengetahui,', 20, y);
    doc.text('Koordinator / Examiner Survey,', 20, y + 4);

    doc.text('Disetujui oleh,', 130, y);
    doc.text(`Kepala ${instansi.nama || 'Puskesmas / Klinik'}`, 130, y + 4);

    y += 18;
    doc.setFont('Helvetica', 'bold');
    doc.text(examinerName, 20, y);
    doc.setFont('Helvetica', 'normal');
    doc.text('SIP / NIP Terapis Gigi', 20, y + 4);

    doc.setFont('Helvetica', 'bold');
    doc.text(instansi.kepala, 130, y);
    doc.setFont('Helvetica', 'normal');
    doc.text(`NIP. ${instansi.nip}`, 130, y + 4);

    // Footer
    doc.setLineWidth(0.3);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 280, 196, 280);
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text('Dokumen Laporan Uji Biostatistik DentaSync Pro | Siap Cetak (Print-Friendly)', 14, 285);

    doc.save(`Laporan_Uji_Biostatistik_${Date.now()}.pdf`);
  } catch (err) {
    console.error('Failed to generate Bivariate PDF:', err);
    alert('Gagal mengunduh Laporan PDF. Silakan coba lagi.');
  }
}

