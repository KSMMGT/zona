import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Copy,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { ConfirmActionRequest, PanenConfigData, SavedPanenFlock } from '../types/mgt';
import {
  buildWaUrl,
  calcAutoRangeBw,
  fmtId,
  fmtShortDate,
  getTodayIso,
} from '../utils/formatters';

// ==========================================
// 1. INPUT PROSPEK KSM
// ==========================================
interface InputProspekViewProps {
  onSave: (data: Record<string, string>) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
  onToast: (msg: string) => void;
}

const EMPTY_PROSPEK: Record<string, string> = {
  tglProspek: getTodayIso(),
  jmlKunjungan: '1',
  namaFlok: '',
  profesi: '',
  nomorHp: '',
  alamat: '',
  zona: '',
  populasi: '',
  jumlahKandang: '',
  statusKandang: 'Milik Sendiri',
  ukuranKandang: '',
  umurAyam: '',
  kemitraan: '',
  lamaGabung: '',
  recordIp: '',
  recordRhpp: '',
  infoPelanggan: '',
  minatGabung: '50%',
  keluhKesah: '',
  infoTambahan: '',
};

export function InputProspekView({ onSave, onRequestConfirm, onToast }: InputProspekViewProps) {
  const [form, setForm] = useState<Record<string, string>>({ ...EMPTY_PROSPEK, tglProspek: getTodayIso() });

  const setField = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const waPreview = useMemo(() => {
    return [
      `*LAPORAN PROSPEK KSM*`,
      `Tanggal: ${form.tglProspek || '-'} (Kunjungan ke-${form.jmlKunjungan || '1'})`,
      `Nama Flok / Peternak: *${form.namaFlok || '-'}*`,
      `Profesi: ${form.profesi || '-'} · HP: ${form.nomorHp || '-'}`,
      `Alamat: ${form.alamat || '-'} · Zona: ${form.zona || '-'}`,
      `Kandang: Pop ${form.populasi || '-'} · ${form.jumlahKandang || '-'} unit · ${form.statusKandang || '-'} (${form.ukuranKandang || '-'})`,
      `Umur Ayam: ${form.umurAyam || '-'} hari`,
      `Kemitraan Saat Ini: ${form.kemitraan || '-'} (${form.lamaGabung || '-'})`,
      `Record IP: ${form.recordIp || '-'} · RHPP: ${form.recordRhpp || '-'}`,
      `Minat Gabung: *${form.minatGabung || '-'}*`,
      `Keluh Kesah: ${form.keluhKesah || '-'}`,
      form.infoTambahan ? `Catatan: ${form.infoTambahan}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [form]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.namaFlok.trim()) return;
    onRequestConfirm({
      title: 'Simpan Laporan Prospek KSM',
      description: 'Baris laporan baru akan ditambahkan ke sheet LAPORAN_PROSPEK di Google Sheets.',
      sheetName: 'LAPORAN_PROSPEK',
      details: [
        `Nama Flok: ${form.namaFlok}`,
        `Tanggal: ${form.tglProspek}`,
        `Populasi: ${form.populasi || '-'} · Minat: ${form.minatGabung || '-'}`,
      ],
      onConfirm: async () => {
        await onSave(form);
        setForm({ ...EMPTY_PROSPEK, tglProspek: getTodayIso() });
      },
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-5 lg:col-span-2">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-slate-900">Form Laporan Prospek KSM</h3>
          <p className="text-xs text-slate-500">Data tersimpan otomatis ke tab LAPORAN_PROSPEK</p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Tanggal Prospek *</label>
            <input type="date" value={form.tglProspek} onChange={(e) => setField('tglProspek', e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Jumlah Kunjungan</label>
            <input type="number" value={form.jmlKunjungan} onChange={(e) => setField('jmlKunjungan', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Flok / Peternak *</label>
            <input type="text" required value={form.namaFlok} onChange={(e) => setField('namaFlok', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nomor HP / WA</label>
            <input type="text" value={form.nomorHp} onChange={(e) => setField('nomorHp', e.target.value)} placeholder="08..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Profesi</label>
            <input type="text" value={form.profesi} onChange={(e) => setField('profesi', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Zona / Wilayah</label>
            <input type="text" value={form.zona} onChange={(e) => setField('zona', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Alamat Lengkap</label>
            <input type="text" value={form.alamat} onChange={(e) => setField('alamat', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Populasi (Ekor)</label>
            <input type="number" value={form.populasi} onChange={(e) => setField('populasi', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Jumlah & Ukuran Kandang</label>
            <div className="mt-1 flex gap-2">
              <input type="text" placeholder="Jml" value={form.jumlahKandang} onChange={(e) => setField('jumlahKandang', e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
              <input type="text" placeholder="Ukuran (mis. 10x60)" value={form.ukuranKandang} onChange={(e) => setField('ukuranKandang', e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Status Kandang</label>
            <select value={form.statusKandang} onChange={(e) => setField('statusKandang', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option>Milik Sendiri</option>
              <option>Sewa</option>
              <option>Bagi Hasil</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Umur Ayam (Hari)</label>
            <input type="number" value={form.umurAyam} onChange={(e) => setField('umurAyam', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Kemitraan Saat Ini</label>
            <input type="text" value={form.kemitraan} onChange={(e) => setField('kemitraan', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Lama Gabung</label>
            <input type="text" value={form.lamaGabung} onChange={(e) => setField('lamaGabung', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Record IP / RHPP</label>
            <div className="mt-1 flex gap-2">
              <input type="text" placeholder="IP" value={form.recordIp} onChange={(e) => setField('recordIp', e.target.value)} className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
              <input type="text" placeholder="RHPP" value={form.recordRhpp} onChange={(e) => setField('recordRhpp', e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Minat Gabung</label>
            <select value={form.minatGabung} onChange={(e) => setField('minatGabung', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {['10%', '20%', '30%', '40%', '50%', '60%', '70%', '80%', '90%', '100%'].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Keluh Kesah</label>
            <textarea rows={2} value={form.keluhKesah} onChange={(e) => setField('keluhKesah', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Informasi Tambahan</label>
            <textarea rows={2} value={form.infoTambahan} onChange={(e) => setField('infoTambahan', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setForm({ ...EMPTY_PROSPEK, tglProspek: getTodayIso() })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan ke LAPORAN_PROSPEK
          </button>
        </div>
      </form>

      <aside className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
        <h4 className="font-display text-sm font-bold text-slate-900">Pratinjau WhatsApp</h4>
        <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700">
          {waPreview}
        </pre>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(waPreview);
              onToast('Teks prospek disalin.');
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            Salin
          </button>
          <a
            href={buildWaUrl('', waPreview)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Kirim WA
          </a>
        </div>
      </aside>
    </div>
  );
}

// ==========================================
// 2. INPUT POAC
// ==========================================
interface InputPoacViewProps {
  onSave: (data: {
    namaFlok: string;
    planning: string;
    organizing: string;
    actuating: string;
    control: string;
    progres: number;
  }) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

const POAC_PRESETS = [
  'Perbaikan brooding & pemanas',
  'Penyesuaian ventilasi & blower',
  'Grading & penjarangan kepadatan',
  'Evaluasi FI & kualitas sekam',
  'Ceklist kelistrikan & genset',
];

export function InputPoacView({ onSave, onRequestConfirm }: InputPoacViewProps) {
  const [namaFlok, setNamaFlok] = useState('');
  const [planning, setPlanning] = useState('');
  const [organizing, setOrganizing] = useState('');
  const [actuating, setActuating] = useState('');
  const [control, setControl] = useState('');
  const [progres, setProgres] = useState(0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!namaFlok.trim() || !planning.trim()) return;
    onRequestConfirm({
      title: `Tambah Item POAC (${namaFlok})`,
      description: 'Item POAC baru akan ditambahkan ke baris terakhir sheet POAC.',
      sheetName: 'POAC',
      details: [`Nama Flok: ${namaFlok}`, `Planning: ${planning}`, `Progres awal: ${progres}%`],
      onConfirm: async () => {
        await onSave({ namaFlok, planning, organizing, actuating, control, progres });
        setNamaFlok('');
        setPlanning('');
        setOrganizing('');
        setActuating('');
        setControl('');
        setProgres(0);
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-5">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="font-display text-base font-bold text-slate-900">Input POAC Baru</h3>
        <p className="text-xs text-slate-500">Tambahkan rencana tindakan lapangan langsung ke tab POAC</p>
      </div>

      <div className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Nama Flok *</label>
          <input
            type="text"
            required
            value={namaFlok}
            onChange={(e) => setNamaFlok(e.target.value)}
            placeholder="Contoh: BUDI SANTOSO 01"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Planning *</label>
          <textarea
            rows={2}
            required
            value={planning}
            onChange={(e) => setPlanning(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {POAC_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlanning((prev) => (prev ? `${prev}; ${p}` : p))}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 hover:border-blue-300 hover:text-blue-700"
              >
                + {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Organizing (PIC)</label>
            <input type="text" value={organizing} onChange={(e) => setOrganizing(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Actuating</label>
            <input type="text" value={actuating} onChange={(e) => setActuating(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Control / Target</label>
            <input type="text" value={control} onChange={(e) => setControl(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Progres Awal</span>
            <span className="font-mono text-blue-700 tabular-nums">{progres}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progres}
            onChange={(e) => setProgres(Number(e.target.value))}
            className="mt-1.5 w-full accent-blue-600"
          />
        </div>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Save className="h-3.5 w-3.5" />
          Simpan ke Sheet POAC
        </button>
      </div>
    </form>
  );
}

// ==========================================
// 3. INPUT PANEN & KALKULATOR RHPP
// ==========================================
interface PanenFeedRow {
  id: number;
  nama: string;
  zak: number;
  isFinisher: boolean;
}

interface PanenDoRow {
  id: number;
  tgl: string;
  umur: number;
  ekor: number;
  tonase: number;
  manualPrice: string;
}

interface PanenStokRow {
  id: number;
  ekor: number;
  bw: number;
  manualRange: string;
}

interface InputPanenViewProps {
  config: PanenConfigData | null;
  loading: boolean;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
  onToast: (msg: string) => void;
}

export function InputPanenView({
  config,
  loading,
  onSave,
  onRequestConfirm,
  onToast,
}: InputPanenViewProps) {
  const [selectedRowNumber, setSelectedRowNumber] = useState<number>(0);
  const [namaFlok, setNamaFlok] = useState('');
  const [populasi, setPopulasi] = useState<number>(0);
  const [deplesi, setDeplesi] = useState<number>(0);
  const [pakanTerkirim, setPakanTerkirim] = useState<number>(0);
  const [pakanTerpakai, setPakanTerpakai] = useState<number>(0);
  const [totalOvk, setTotalOvk] = useState<number>(0);
  const [catatanWa, setCatatanWa] = useState('');

  const [feedRows, setFeedRows] = useState<PanenFeedRow[]>([
    { id: 1, nama: '', zak: 0, isFinisher: false },
    { id: 2, nama: '', zak: 0, isFinisher: true },
  ]);
  const [doRows, setDoRows] = useState<PanenDoRow[]>([
    { id: 1, tgl: getTodayIso(), umur: 32, ekor: 0, tonase: 0, manualPrice: '' },
  ]);
  const [stokRows, setStokRows] = useState<PanenStokRow[]>([]);

  useEffect(() => {
    if (!config?.feeds.length) return;
    setFeedRows((prev) =>
      prev.map((row, idx) => {
        if (row.nama) return row;
        const finisher = config.feeds.find((f) => f.jenis.includes('FIN'));
        const starter = config.feeds.find((f) => !f.jenis.includes('FIN')) || config.feeds[0];
        if (idx === 0 && starter) return { ...row, nama: starter.nama };
        if (idx === 1 && finisher) return { ...row, nama: finisher.nama, isFinisher: true };
        return row;
      })
    );
  }, [config]);

  const lookupBwPrice = (bw: number): number => {
    if (!config?.bwTiers.length || bw <= 0) return 0;
    let price = config.bwTiers[0].harga;
    for (const tier of config.bwTiers) {
      if (bw >= tier.bwMin) price = tier.harga;
      else break;
    }
    return price;
  };

  const lookupFcrStd = (bw: number): number => {
    if (!config?.stdList.length || bw <= 0) return 0;
    let best = config.stdList[0];
    let bestDiff = Math.abs(bw - best.bw);
    for (const s of config.stdList) {
      const d = Math.abs(bw - s.bw);
      if (d < bestDiff) {
        best = s;
        bestDiff = d;
      }
    }
    return best.fcr;
  };

  const loadSavedFlock = (flock: SavedPanenFlock) => {
    setSelectedRowNumber(flock.rowNumber);
    setNamaFlok(flock.namaFlok);
    setPopulasi(flock.populasi);
    setDeplesi(flock.deplesi);
    setPakanTerkirim(flock.pakanTerkirim);
    setPakanTerpakai(flock.pakanTerpakai);
    setTotalOvk(flock.totalOvk);
    setCatatanWa(flock.catatanWa);
    onToast(`Data tersimpan "${flock.namaFlok}" dimuat.`);
  };

  const calc = useMemo(() => {
    const hargaDoc = config?.hargaDoc || 8800;
    const sisaPakan = Math.max(0, pakanTerkirim - pakanTerpakai);
    const nonFinisherZak = feedRows.filter((f) => !f.isFinisher).reduce((a, b) => a + (Number(b.zak) || 0), 0);
    const autoFinisherZak = Math.max(0, pakanTerpakai - nonFinisherZak);

    const feedDetails = feedRows.map((row) => {
      const zak = row.isFinisher ? autoFinisherZak : Number(row.zak) || 0;
      const kg = zak * 50;
      const feedMeta = config?.feeds.find((f) => f.nama === row.nama);
      const harga = feedMeta?.harga || 0;
      return { ...row, zak, kg, harga, subtotal: kg * harga };
    });

    const totalBeliPakan = feedDetails.reduce((a, b) => a + b.subtotal, 0);
    const totalPakanKg = pakanTerpakai * 50;

    let totalEkoran = 0;
    let totalTonase = 0;
    let totalJualDaging = 0;
    let weightedAge = 0;

    const doDetails = doRows.map((row) => {
      const bw = row.ekor > 0 ? row.tonase / row.ekor : 0;
      const autoPrice = lookupBwPrice(bw);
      const harga = row.manualPrice !== '' && !isNaN(Number(row.manualPrice)) ? Number(row.manualPrice) : autoPrice;
      const omzet = row.tonase * harga;
      totalEkoran += Number(row.ekor) || 0;
      totalTonase += Number(row.tonase) || 0;
      totalJualDaging += omzet;
      weightedAge += (Number(row.ekor) || 0) * (Number(row.umur) || 0);
      return { ...row, bw, autoPrice, harga, omzet };
    });

    const umurRataan = totalEkoran > 0 ? weightedAge / totalEkoran : 0;
    const bwRataan = totalEkoran > 0 ? totalTonase / totalEkoran : 0;
    const dhPct = populasi > 0 ? ((populasi - deplesi) / populasi) * 100 : 0;
    const fcrAktual = totalTonase > 0 ? totalPakanKg / totalTonase : 0;
    const fcrStd = lookupFcrStd(bwRataan);
    const diffFcr = fcrAktual && fcrStd ? fcrAktual - fcrStd : 0;
    const ip = fcrAktual > 0 && umurRataan > 0 ? ((dhPct * bwRataan) / (fcrAktual * umurRataan)) * 100 : 0;

    const totalBeliDoc = populasi * hargaDoc;
    const totalSapronak = totalBeliDoc + totalBeliPakan + totalOvk;
    const rhpp = totalJualDaging - totalSapronak;
    const rhppPerEkor = populasi > 0 ? rhpp / populasi : 0;
    const hppPerKg = totalTonase > 0 ? totalSapronak / totalTonase : 0;

    const sisaHidup = Math.max(0, populasi - deplesi);
    const totalStokEkor = stokRows.reduce((a, b) => a + (Number(b.ekor) || 0), 0);
    const selisihAyam = sisaHidup - (totalEkoran + totalStokEkor);

    return {
      hargaDoc,
      sisaPakan,
      feedDetails,
      totalBeliPakan,
      totalPakanKg,
      doDetails,
      totalEkoran,
      totalTonase,
      totalJualDaging,
      umurRataan,
      bwRataan,
      dhPct,
      fcrAktual,
      fcrStd,
      diffFcr,
      ip,
      totalBeliDoc,
      totalSapronak,
      rhpp,
      rhppPerEkor,
      hppPerKg,
      selisihAyam,
    };
  }, [config, populasi, deplesi, pakanTerkirim, pakanTerpakai, totalOvk, feedRows, doRows, stokRows]);

  const waText = useMemo(() => {
    const lines = [
      `*LAPORAN PANEN & EST. RHPP — ${namaFlok || 'FLOK'}*`,
      `Populasi: ${fmtId(populasi)} · Deplesi: ${fmtId(deplesi)} · DH: ${fmtId(calc.dhPct, 2)}%`,
      `Pakan: Kirim ${fmtId(pakanTerkirim)} zak · Pakai ${fmtId(pakanTerpakai)} zak · Sisa ${fmtId(calc.sisaPakan)} zak`,
      `Panen: ${fmtId(calc.totalEkoran)} ekor · ${fmtId(calc.totalTonase, 1)} kg · BW ${fmtId(calc.bwRataan, 2)} kg`,
      `Umur: ${fmtId(calc.umurRataan, 1)} hr · FCR: ${fmtId(calc.fcrAktual, 3)} (STD ${fmtId(calc.fcrStd, 3)}, Diff ${calc.diffFcr >= 0 ? '+' : ''}${fmtId(calc.diffFcr, 3)})`,
      `Est. IP: *${fmtId(calc.ip, 0)}*`,
      `Est. RHPP: *Rp ${fmtId(calc.rhpp)}* (Rp ${fmtId(calc.rhppPerEkor)}/ekor)`,
      `HPP/Kg: Rp ${fmtId(calc.hppPerKg)}`,
    ];
    if (stokRows.length > 0) {
      lines.push('');
      lines.push('*Estimasi Stok Kandang:*');
      stokRows.forEach((s, i) => {
        const rng = s.manualRange || calcAutoRangeBw(s.bw);
        lines.push(`${i + 1}. ${fmtId(s.ekor)} ekor · BW ${fmtId(s.bw, 2)} kg (Range ${rng || '-'})`);
      });
    }
    if (catatanWa.trim()) {
      lines.push('');
      lines.push(`Nb: ${catatanWa.trim()}`);
    }
    return lines.join('\n');
  }, [namaFlok, populasi, deplesi, pakanTerkirim, pakanTerpakai, calc, stokRows, catatanWa]);

  const handleSavePanen = () => {
    if (!namaFlok.trim()) {
      onToast('Nama flok wajib diisi sebelum menyimpan.');
      return;
    }
    const payload = {
      rowNumber: selectedRowNumber,
      namaFlok: namaFlok.trim(),
      populasi,
      deplesi,
      dhPct: Number(calc.dhPct.toFixed(2)),
      pakanTerkirim,
      pakanTerpakai,
      sisaPakan: calc.sisaPakan,
      rincianPakan: calc.feedDetails.map((f) => `${f.nama}:${f.zak}zak`).join(' | '),
      totalOvk,
      umurRataan: Number(calc.umurRataan.toFixed(2)),
      totalEkoran: calc.totalEkoran,
      totalTonase: Number(calc.totalTonase.toFixed(2)),
      bwRataan: Number(calc.bwRataan.toFixed(3)),
      fcrAktual: Number(calc.fcrAktual.toFixed(3)),
      fcrStd: Number(calc.fcrStd.toFixed(3)),
      diffFcr: Number(calc.diffFcr.toFixed(3)),
      ip: Math.round(calc.ip),
      totalBeliDoc: Math.round(calc.totalBeliDoc),
      totalBeliPakan: Math.round(calc.totalBeliPakan),
      totalJualDaging: Math.round(calc.totalJualDaging),
      rhpp: Math.round(calc.rhpp),
      rincianDo: calc.doDetails
        .map((d) => `${fmtShortDate(d.tgl)} ${d.ekor}ek/${d.tonase}kg @${fmtId(d.harga)}`)
        .join(' | '),
      catatanWa,
      rincianStok: stokRows
        .map((s) => `${s.ekor}ek BW ${s.bw} (${s.manualRange || calcAutoRangeBw(s.bw)})`)
        .join(' | '),
    };

    onRequestConfirm({
      title: selectedRowNumber >= 2 ? `Perbarui Data Panen (${namaFlok})` : `Simpan Data Panen Baru (${namaFlok})`,
      description:
        selectedRowNumber >= 2
          ? `Baris #${selectedRowNumber} pada sheet DATA_PANEN_RHPP akan diperbarui.`
          : 'Baris perhitungan panen & RHPP baru akan ditambahkan ke sheet DATA_PANEN_RHPP.',
      sheetName: 'DATA_PANEN_RHPP',
      details: [
        `Flok: ${namaFlok}`,
        `Panen: ${fmtId(calc.totalEkoran)} ekor · ${fmtId(calc.totalTonase, 1)} kg · BW ${fmtId(calc.bwRataan, 2)}`,
        `FCR ${fmtId(calc.fcrAktual, 3)} · IP ${fmtId(calc.ip, 0)} · RHPP Rp ${fmtId(calc.rhpp)}`,
      ],
      onConfirm: () => onSave(payload),
    });
  };

  if (loading && !config) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        {/* Saved flocks loader */}
        {config?.savedFlocks && config.savedFlocks.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 flex-1">
              <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">Muat Flok Tersimpan:</label>
              <select
                value={selectedRowNumber}
                onChange={(e) => {
                  const rn = Number(e.target.value);
                  if (rn === 0) {
                    setSelectedRowNumber(0);
                    return;
                  }
                  const found = config.savedFlocks.find((f) => f.rowNumber === rn);
                  if (found) loadSavedFlock(found);
                }}
                className="flex-1 max-w-xs rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              >
                <option value={0}>-- Input Baru --</option>
                {config.savedFlocks.map((f) => (
                  <option key={f.rowNumber} value={f.rowNumber}>
                    {f.namaFlok} (Baris #{f.rowNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs font-mono text-slate-500">
              Harga DOC Sheet: Rp {fmtId(calc.hargaDoc)}
            </div>
          </div>
        )}

        {/* Data Dasar Flok */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">1. Data Dasar & Pakan (1 Zak = 50 Kg)</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">Nama Flok *</label>
              <input
                type="text"
                value={namaFlok}
                onChange={(e) => setNamaFlok(e.target.value)}
                placeholder="Nama peternak / kandang"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Populasi (Ekor)</label>
              <input type="number" value={populasi || ''} onChange={(e) => setPopulasi(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Deplesi (Ekor)</label>
              <input type="number" value={deplesi || ''} onChange={(e) => setDeplesi(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Total OVK (Rp)</label>
              <input type="number" value={totalOvk || ''} onChange={(e) => setTotalOvk(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Pakan Terkirim (Zak)</label>
              <input type="number" step="any" value={pakanTerkirim || ''} onChange={(e) => setPakanTerkirim(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Pakan Terpakai (Zak)</label>
              <input type="number" step="any" value={pakanTerpakai || ''} onChange={(e) => setPakanTerpakai(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Sisa Pakan (Zak)</label>
              <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-slate-700 tabular-nums">
                {fmtId(calc.sisaPakan, 1)} zak
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Rincian Pakan (Finisher otomatis = Terpakai − Non-Finisher)</span>
              <button
                type="button"
                onClick={() =>
                  setFeedRows((p) => [...p, { id: Date.now(), nama: config?.feeds[0]?.nama || '', zak: 0, isFinisher: false }])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Pakan
              </button>
            </div>
            {calc.feedDetails.map((f) => (
              <div key={f.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                <select
                  value={f.nama}
                  onChange={(e) =>
                    setFeedRows((prev) => prev.map((r) => (r.id === f.id ? { ...r, nama: e.target.value } : r)))
                  }
                  className="col-span-5 rounded-lg border border-slate-300 px-2 py-1.5"
                >
                  <option value="">-- Pakan --</option>
                  {(config?.feeds || []).map((opt) => (
                    <option key={opt.nama} value={opt.nama}>
                      {opt.nama} (Rp {fmtId(opt.harga)}/kg)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  disabled={f.isFinisher}
                  value={f.zak || ''}
                  onChange={(e) =>
                    setFeedRows((prev) => prev.map((r) => (r.id === f.id ? { ...r, zak: Number(e.target.value) || 0 } : r)))
                  }
                  placeholder="Zak"
                  className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 font-mono disabled:bg-slate-100"
                />
                <label className="col-span-2 flex items-center gap-1 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={f.isFinisher}
                    onChange={(e) =>
                      setFeedRows((prev) => prev.map((r) => (r.id === f.id ? { ...r, isFinisher: e.target.checked } : r)))
                    }
                  />
                  Auto Fin
                </label>
                <div className="col-span-2 text-right font-mono text-slate-700 tabular-nums">
                  Rp {fmtId(f.subtotal)}
                </div>
                <button
                  type="button"
                  onClick={() => setFeedRows((prev) => prev.filter((r) => r.id !== f.id))}
                  className="col-span-1 flex justify-end text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Rincian DO Panen */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">2. Rincian DO Panen (Harga Kontrak Otomatis by BW)</h3>
            <button
              type="button"
              onClick={() =>
                setDoRows((p) => [...p, { id: Date.now(), tgl: getTodayIso(), umur: 33, ekor: 0, tonase: 0, manualPrice: '' }])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah DO
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-2">Tanggal</th>
                  <th className="py-2 pr-2">Umur</th>
                  <th className="py-2 pr-2">Ekor</th>
                  <th className="py-2 pr-2">Tonase (Kg)</th>
                  <th className="py-2 pr-2 text-right">BW</th>
                  <th className="py-2 pr-2">Harga/Kg</th>
                  <th className="py-2 text-right">Omzet</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calc.doDetails.map((d) => (
                  <tr key={d.id}>
                    <td className="py-1.5 pr-2">
                      <input type="date" value={d.tgl} onChange={(e) => setDoRows((p) => p.map((r) => (r.id === d.id ? { ...r, tgl: e.target.value } : r)))} className="rounded border border-slate-300 px-1.5 py-1 text-xs" />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input type="number" value={d.umur || ''} onChange={(e) => setDoRows((p) => p.map((r) => (r.id === d.id ? { ...r, umur: Number(e.target.value) || 0 } : r)))} className="w-14 rounded border border-slate-300 px-1.5 py-1 font-mono" />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input type="number" value={d.ekor || ''} onChange={(e) => setDoRows((p) => p.map((r) => (r.id === d.id ? { ...r, ekor: Number(e.target.value) || 0 } : r)))} className="w-20 rounded border border-slate-300 px-1.5 py-1 font-mono" />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input type="number" step="any" value={d.tonase || ''} onChange={(e) => setDoRows((p) => p.map((r) => (r.id === d.id ? { ...r, tonase: Number(e.target.value) || 0 } : r)))} className="w-20 rounded border border-slate-300 px-1.5 py-1 font-mono" />
                    </td>
                    <td className="py-1.5 pr-2 text-right font-mono tabular-nums">{fmtId(d.bw, 2)}</td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        placeholder={d.autoPrice ? String(d.autoPrice) : 'Auto'}
                        value={d.manualPrice}
                        onChange={(e) => setDoRows((p) => p.map((r) => (r.id === d.id ? { ...r, manualPrice: e.target.value } : r)))}
                        className="w-24 rounded border border-slate-300 px-1.5 py-1 font-mono"
                      />
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold tabular-nums">Rp {fmtId(d.omzet)}</td>
                    <td className="py-1.5 pl-2">
                      <button type="button" onClick={() => setDoRows((p) => p.filter((r) => r.id !== d.id))} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Estimasi Stok Kandang */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">3. Estimasi Stok Kandang & Catatan WA</h3>
            <button
              type="button"
              onClick={() => setStokRows((p) => [...p, { id: Date.now(), ekor: 0, bw: 0, manualRange: '' }])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Stok
            </button>
          </div>
          {stokRows.map((s) => (
            <div key={s.id} className="grid grid-cols-12 items-center gap-2 text-xs">
              <input type="number" placeholder="Ekor" value={s.ekor || ''} onChange={(e) => setStokRows((p) => p.map((r) => (r.id === s.id ? { ...r, ekor: Number(e.target.value) || 0 } : r)))} className="col-span-3 rounded border border-slate-300 px-2 py-1.5 font-mono" />
              <input type="number" step="any" placeholder="BW (Kg)" value={s.bw || ''} onChange={(e) => setStokRows((p) => p.map((r) => (r.id === s.id ? { ...r, bw: Number(e.target.value) || 0 } : r)))} className="col-span-3 rounded border border-slate-300 px-2 py-1.5 font-mono" />
              <input
                type="text"
                placeholder={`Auto: ${calcAutoRangeBw(s.bw) || '-'}`}
                value={s.manualRange}
                onChange={(e) => setStokRows((p) => p.map((r) => (r.id === s.id ? { ...r, manualRange: e.target.value } : r)))}
                className="col-span-5 rounded border border-slate-300 px-2 py-1.5"
              />
              <button type="button" onClick={() => setStokRows((p) => p.filter((r) => r.id !== s.id))} className="col-span-1 flex justify-end text-slate-400 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <textarea
            rows={2}
            value={catatanWa}
            onChange={(e) => setCatatanWa(e.target.value)}
            placeholder="Catatan tambahan / Nb untuk laporan WA..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </section>
      </div>

      {/* Live RHPP Summary & WA Panel */}
      <aside className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-display text-sm font-bold text-slate-900">Ringkasan RHPP Live</h3>
            <span className="font-mono text-xs font-bold text-blue-700 tabular-nums">IP {fmtId(calc.ip, 0)}</span>
          </div>

          {calc.selisihAyam !== 0 && populasi > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Selisih ayam hidup vs panen+stok: <strong className="font-mono">{fmtId(calc.selisihAyam)} ekor</strong>
              </span>
            </div>
          )}

          <dl className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between">
              <dt className="text-slate-500">DH · Umur Rataan</dt>
              <dd className="font-mono font-semibold text-slate-900">{fmtId(calc.dhPct, 2)}% · {fmtId(calc.umurRataan, 1)} hr</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">BW · FCR (STD)</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {fmtId(calc.bwRataan, 2)} kg · {fmtId(calc.fcrAktual, 3)} ({fmtId(calc.fcrStd, 3)})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Diff FCR</dt>
              <dd className={`font-mono font-bold ${calc.diffFcr <= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {calc.diffFcr >= 0 ? '+' : ''}{fmtId(calc.diffFcr, 3)}
              </dd>
            </div>
            <div className="border-t border-slate-100 pt-2 flex justify-between">
              <dt className="text-slate-500">Total Beli DOC</dt>
              <dd className="font-mono text-slate-800">Rp {fmtId(calc.totalBeliDoc)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Total Beli Pakan</dt>
              <dd className="font-mono text-slate-800">Rp {fmtId(calc.totalBeliPakan)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Total Jual Daging</dt>
              <dd className="font-mono font-semibold text-slate-900">Rp {fmtId(calc.totalJualDaging)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">HPP / Kg</dt>
              <dd className="font-mono text-slate-800">Rp {fmtId(calc.hppPerKg)}</dd>
            </div>
            <div className="border-t border-slate-200 pt-2.5 flex justify-between text-sm">
              <dt className="font-bold text-slate-900">Estimasi RHPP</dt>
              <dd className={`font-mono font-extrabold ${calc.rhpp >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                Rp {fmtId(calc.rhpp)}
              </dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-slate-500">RHPP / Ekor</dt>
              <dd className="font-mono font-semibold text-slate-700">Rp {fmtId(calc.rhppPerEkor)}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={handleSavePanen}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Save className="h-3.5 w-3.5" />
            {selectedRowNumber >= 2 ? 'Perbarui di DATA_PANEN_RHPP' : 'Simpan ke DATA_PANEN_RHPP'}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h4 className="font-display text-sm font-bold text-slate-900">Pratinjau Laporan WA</h4>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
            {waText}
          </pre>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(waText);
                onToast('Ringkasan panen disalin.');
              }}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" /> Salin
            </button>
            <a
              href={buildWaUrl('', waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Kirim WA
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}
