export const TS_CANONICAL_ORDER = ['BRAM', 'BAYU', 'YOYOK', 'HUDA', 'FAATIH', 'HAKIM'] as const;

export const TS_FULLNAME_DEFAULTS: Record<string, string> = {
  BRAM: 'BRAMANTHAYOGA WIDIGDAYANA',
  BAYU: 'BAYU TRI NUGROHO',
  YOYOK: 'YOYOK FEBRIHANSAH',
  HUDA: 'SHOLIKUL HUDA',
  FAATIH: "ACHMAD FAATIH 'ATHOILLAH",
  HAKIM: 'HAKIM SURYA RAHARJA',
};

export const WP_TEAM = [
  { name: 'Huda', role: 'TS' },
  { name: 'Bayu', role: 'TS' },
  { name: 'Faatih', role: 'TS' },
  { name: 'Bram', role: 'TS' },
  { name: 'Yoyok', role: 'TS' },
  { name: 'Hakim', role: 'TS' },
  { name: 'Lilik', role: 'SS' },
  { name: 'Agus', role: 'ET' },
  { name: 'Muhtadin', role: 'PH' },
  { name: 'Sandy', role: 'PH' },
] as const;

export const WP_DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export const WP_MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

export const WP_QUICK_ACTIVITIES = [
  'Nekropsi', 'Monitor grading', 'Monitor FI', 'Monitor culling',
  'Monitor FI dan brooding', 'Planning grading', 'Kawal FI minggu kedua',
  'Monitor stock', 'Monitor kualitas sekam', 'Monitor rasio peralatan',
  'Monitor Supporting dan diff', 'Cek perkandangan', 'Sj Doc', 'SKB',
  'Update BW', 'Target Grading', 'Ceklist H-2', 'Closing',
];

export function normalizeTsAlias(raw: unknown): string {
  let u = String(raw || '').trim().toUpperCase();
  if (!u) return '';
  u = u.replace(/^TS[\s.:-]+/, '').trim();
  if (!u) return '';

  if (u.includes('BRAM')) return 'BRAM';
  if (u.includes('BAYU')) return 'BAYU';
  if (u.includes('YOYOK')) return 'YOYOK';
  if (u.includes('HUDA')) return 'HUDA';
  if (u.includes('FAATIH') || u.includes('FATIH')) return 'FAATIH';
  if (u.includes('HAKIM')) return 'HAKIM';
  return u;
}

export function normalizeFlokMatchKey(raw: unknown): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/\b(FARM|KANDANG|PLASMA|FLOK)\b/g, ' ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

export function parseIndoNum(v: unknown): number {
  if (typeof v === 'number' && !isNaN(v)) return v;
  let s = String(v ?? '').replace(/Rp/gi, '').replace(/%/g, '').trim();
  if (!s) return 0;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',') && !s.includes('.')) {
    s = s.replace(',', '.');
  } else if (s.includes('.') && !s.includes(',') && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else {
    s = s.replace(/,/g, '');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

export function fmtId(n: number | string | null | undefined, decimals = 0): string {
  const num = Number(n || 0);
  if (isNaN(num)) return '0';
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtIdMax(n: number | string | null | undefined, maxDec = 2): string {
  const num = Number(n || 0);
  if (isNaN(num)) return '0';
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDec,
  });
}

export function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getMondayOfWeekIso(dateObj?: Date): string {
  const d = dateObj ? new Date(dateObj.getTime()) : new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDaysIso(isoStr: string, daysToAdd: number): string {
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + daysToAdd);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function formatIndoFullDate(isoStr: string): string {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return isoStr || '';
  const [y, m, d] = isoStr.split('-');
  return `${d} ${WP_MONTHS_ID[Number(m) - 1] || m} ${y}`;
}

export function formatIndoShortDate(isoStr: string): string {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return isoStr || '';
  const [, m, d] = isoStr.split('-');
  const mShort = (WP_MONTHS_ID[Number(m) - 1] || '').slice(0, 3);
  return `${d}-${mShort}`;
}

export function fmtShortDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const p = iso.split('-');
  return `${p[2]}/${p[1]}/${p[0].slice(2)}`;
}

export function serialToDate(serial: number): Date | null {
  if (typeof serial !== 'number' || isNaN(serial) || serial < 20000 || serial > 90000) return null;
  const utcDays = Math.floor(serial - 25569);
  return new Date(utcDays * 86400 * 1000);
}

export function parseMonthInfo(rawVal: unknown, dispVal: unknown): { key: string; label: string } {
  const monthMap: Record<string, number> = {
    jan: 0, januari: 0, january: 0,
    feb: 1, februari: 1, february: 1,
    mar: 2, maret: 2, march: 2,
    apr: 3, april: 3,
    mei: 4, may: 4,
    jun: 5, juni: 5, june: 5,
    jul: 6, juli: 6, july: 6,
    agu: 7, ags: 7, aug: 7, agustus: 7, august: 7,
    sep: 8, sept: 8, september: 8,
    okt: 9, oct: 9, oktober: 9, october: 9,
    nov: 10, november: 10,
    des: 11, dec: 11, desember: 11, december: 11,
  };

  if (typeof rawVal === 'number') {
    const dt = serialToDate(rawVal);
    if (dt) {
      const yr = dt.getUTCFullYear();
      const mo = dt.getUTCMonth();
      return {
        key: `${yr}-${String(mo + 1).padStart(2, '0')}`,
        label: `${WP_MONTHS_ID[mo]} ${yr}`,
      };
    }
  }

  const s = String(dispVal || '').trim();
  if (!s) return { key: '', label: '' };

  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    const idx = Number(m[2]) - 1;
    if (idx >= 0 && idx < 12) {
      return { key: `${m[1]}-${String(idx + 1).padStart(2, '0')}`, label: `${WP_MONTHS_ID[idx]} ${m[1]}` };
    }
  }

  m = s.match(/^\d{1,2}[-/\s]+([A-Za-z]+)[-/\s]+(\d{2,4})/);
  if (m) {
    const idx = monthMap[m[1].toLowerCase()];
    const yr = m[2].length === 2 ? `20${m[2]}` : m[2];
    if (idx !== undefined) {
      return { key: `${yr}-${String(idx + 1).padStart(2, '0')}`, label: `${WP_MONTHS_ID[idx]} ${yr}` };
    }
  }

  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    // Support both dd/mm/yyyy and mm/dd/yyyy
    const idx = second <= 12 && first > 12 ? second - 1 : first <= 12 ? first - 1 : second - 1;
    const yr = m[3].length === 2 ? `20${m[3]}` : m[3];
    if (idx >= 0 && idx < 12) {
      return { key: `${yr}-${String(idx + 1).padStart(2, '0')}`, label: `${WP_MONTHS_ID[idx]} ${yr}` };
    }
  }

  return { key: '', label: '' };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return '';
}

export function buildWaUrl(phone: string | undefined, message?: string): string {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  const encoded = message ? `?text=${encodeURIComponent(message)}` : '';
  return digits ? `https://wa.me/${digits}${encoded}` : `https://wa.me/${encoded}`;
}

export function getIpTier(ipVal: number | string) {
  const n = typeof ipVal === 'number' ? ipVal : parseIndoNum(ipVal);
  if (!n || isNaN(n) || n <= 0) {
    return { key: 'ip_none', label: '-', textClass: 'text-slate-500', accentHex: '#64748b' };
  }
  const score = Math.round(n);
  if (score >= 400) {
    return { key: 'ip_400', label: 'Istimewa', textClass: 'text-emerald-700', accentHex: '#059669' };
  }
  if (score >= 375) {
    return { key: 'ip_375_399', label: 'Baik', textClass: 'text-blue-700', accentHex: '#2563eb' };
  }
  if (score >= 350) {
    return { key: 'ip_350_374', label: 'Kurang', textClass: 'text-rose-700', accentHex: '#e11d48' };
  }
  return { key: 'ip_under_350', label: 'Evaluasi', textClass: 'text-red-700', accentHex: '#dc2626' };
}

export function calcAutoRangeBw(bw: number): string {
  if (!bw || bw <= 0 || isNaN(bw)) return '';
  const base = Math.floor((bw + 1e-9) * 10) / 10;
  const low = Math.max(0, base - 0.1);
  const high = base + 0.1;
  return `${fmtId(low, 1)}-${fmtId(high, 1)}`;
}
