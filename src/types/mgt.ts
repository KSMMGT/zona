export type NavModuleId =
  | 'DASHBOARD MAPPING PER KECAMATAN'
  | 'TS_PROFILE'
  | 'PERF 26'
  | 'HITUNG EST PERFORM'
  | 'PLAN CI DES 26'
  | 'AMPUAN'
  | 'MAPPING'
  | 'POAC'
  | 'RESUME PROSPEK PER TS'
  | 'WEEKLY_PLAN'
  | 'INPUT_PROSPEK'
  | 'INPUT_POAC'
  | 'INPUT_PANEN';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  url: string;
  sheets: SheetTabMeta[];
}

export interface ConfirmActionRequest {
  title: string;
  description: string;
  sheetName: string;
  details?: string[];
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

// 1. Dashboard Mapping
export interface DashboardRankItem {
  rank: string;
  nama: string;
  populasi: string;
  plasma: string;
}

export interface DashboardRekapItem {
  nama: string;
  populasi: string;
  plasma: string;
}

export interface DashboardPlasmaRow {
  no: string;
  nama: string;
  populasi: string;
  telp: string;
  kemitraan: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
}

export interface DashboardData {
  kpis: {
    totalPopulasi: string;
    totalPlasma: string;
    kecamatanAktif: string;
  };
  topWilayah: DashboardRankItem[];
  topKemitraan: DashboardRankItem[];
  rekapKecamatan: DashboardRekapItem[];
  rekapKemitraan: DashboardRekapItem[];
  daftarKemitraan: string[];
  filterState: {
    kecamatan: string;
    kemitraan: string;
    ringkasanPlasma: string;
    ringkasanPopulasi: string;
  };
  daftarPlasma: DashboardPlasmaRow[];
}

// 2. Plan CI Des 26
export interface PlanCiItem {
  rowNumber: number;
  siklus: string;
  tglRencana: string;
  grade: string;
  ip: string;
  flok: string;
  box: string;
  doc: string;
  feed: string;
  ts: string;
  tsKey: string;
  density: string;
  kelistrikan: string;
  perkandangan: string;
  hasFormula: Record<string, boolean>;
}

export interface PlanCiWeek {
  title: string;
  kodeMinggu: string;
  fluktuasi: string;
  totalBox: string;
  items: PlanCiItem[];
}

export interface PlanCiData {
  weeks: PlanCiWeek[];
  ipColIndex: number;
}

// 3. Ampuan
export interface AmpuanItem {
  rowNumber: number;
  blockIndex: number;
  no: string;
  ts: string;
  tsKey: string;
  namaFlok: string;
  populasi: number;
  populasiDisp: string;
  hasPop: boolean;
  grade: string;
  hasFormula: {
    namaFlok: boolean;
    populasi: boolean;
    grade: boolean;
  };
}

export interface AmpuanTsSection {
  ts: string;
  tsKey: string;
  blockIndex: number;
  headerRow: number;
  items: AmpuanItem[];
  sheetTotalPop: number;
  calcTotalPop: number;
  gradeCounts: Record<string, number>;
}

export interface AmpuanData {
  rangeLabel: string;
  tsSections: AmpuanTsSection[];
  items: AmpuanItem[];
  summary: {
    totalPopulasi: number;
    totalData: number;
    flokAktifPop: number;
    bidikanCount: number;
    totalTs: number;
    gradeCounts: Record<string, number>;
    gradePopTotals: Record<string, number>;
  };
}

// 4. PERF 26
export interface PerfRow {
  rowNumber: number;
  cells: string[];
  rawCells: (number | string)[];
  tsRaw: string;
  ts: string;
  ph: string;
  doc: string;
  pakan: string;
  status: string;
  ipNum: number;
  bulanKey: string;
  bulanLabel: string;
}

export interface PerfData {
  headers: string[];
  rows: PerfRow[];
}

// 5. Hitung Est Perform
export interface EstPerformRow {
  rowNumber: number;
  cells: string[];
  rawG: number | string;
  rawI: number | string;
  rawN: number | string;
  rawP: number | string;
  rawR: number | string;
}

export interface EstPerformKomposisi {
  rowNumber: number;
  jenis: string;
  harga: string;
  persen: number | string;
}

export interface EstPerformData {
  headers: string[];
  rows: EstPerformRow[];
  noteData: {
    pbbhPct: number | string;
    fiPct: number | string;
    depl: number | string;
    ovk: number | string;
    komposisi: EstPerformKomposisi[];
  };
  feedOptions: { nama: string; harga: string }[];
}

// 6. POAC
export interface PoacRow {
  rowNumber: number;
  cells: string[];
  effectiveFlok: string;
  effectivePlanning: string;
  isSubFlok: boolean;
  checked: boolean;
  progres: number | string;
}

export interface PoacData {
  headers: string[];
  rows: PoacRow[];
}

// 7. Mapping
export interface MappingRow {
  rowNumber: number;
  cells: string[];
  tglIso: string;
}

export interface MappingData {
  headers: string[];
  rows: MappingRow[];
}

// 8. Resume Prospek Per TS
export interface ResumeProspekTsRow {
  tsRaw: string;
  tsKey: string;
  totalProspek: number;
  totalProspekDisp: string;
  freqPerMinggu: number;
  freqPerMingguDisp: string;
  rataMinatPct: number;
  rataMinatDisp: string;
  prospekPotensial: number;
  prospekPotensialDisp: string;
  totalPopulasi: number;
  totalPopulasiDisp: string;
  rataPopulasi: number;
  rataPopulasiDisp: string;
  rataKunjungan: number;
  rataKunjunganDisp: string;
  kontribusiPct: number;
  kontribusiDisp: string;
}

export interface ResumeProspekMatrixRow {
  tsRaw: string;
  tsKey: string;
  counts: number[];
  sum: number;
}

export interface ResumeProspekDetailItem {
  rowNumber: number;
  tsRaw: string;
  tsKey: string;
  tglProspek: string;
  kunjungan: string;
  namaFlok: string;
  nomorHp: string;
  alamat: string;
  populasi: number;
  populasiDisp: string;
  kemitraan: string;
  minat: string;
  minatNum: number;
  keluhKesah: string;
}

export interface ResumeProspekData {
  tsRows: ResumeProspekTsRow[];
  totalRow: ResumeProspekTsRow | null;
  weekHeaders: string[];
  matrixRows: ResumeProspekMatrixRow[];
  matrixTotalRow: ResumeProspekMatrixRow | null;
  detailItems: ResumeProspekDetailItem[];
}

// 9. Panen & RHPP
export interface PanenBwTier {
  bwMin: number;
  harga: number;
}

export interface PanenFeedItem {
  nama: string;
  harga: number;
  jenis: string;
}

export interface PanenStdItem {
  bw: number;
  fcr: number;
}

export interface SavedPanenFlock {
  rowNumber: number;
  namaFlok: string;
  populasi: number;
  deplesi: number;
  pakanTerkirim: number;
  pakanTerpakai: number;
  rincianPakan: string;
  totalOvk: number;
  rincianDo: string;
  catatanWa: string;
  rincianStok: string;
}

export interface PanenConfigData {
  bwTiers: PanenBwTier[];
  feeds: PanenFeedItem[];
  hargaDoc: number;
  stdList: PanenStdItem[];
  savedFlocks: SavedPanenFlock[];
}

// 10. Weekly Plan
export interface WeeklyPlanBlock {
  tujuan: string;
  kegiatan: string[];
}

export type WeeklyPlanMap = Record<string, Record<string, WeeklyPlanBlock[]>>;

export interface WeeklyPlanConfig {
  flokSuggestions: string[];
  savedWeeks: string[];
}

// 11. TS Profile 360 Bundle
export interface TsProfileBundle {
  tsList: string[];
  tsFullNames: Record<string, string>;
  perf: PerfData;
  planCi: PlanCiData;
  ampuan: AmpuanData;
  poac: PoacData;
  resumeProspek: ResumeProspekData;
}
