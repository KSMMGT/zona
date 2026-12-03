import { useMemo, useState } from 'react';
import { Filter, MapPin, MessageCircle, Search, Users } from 'lucide-react';
import type { ConfirmActionRequest, DashboardData } from '../types/mgt';
import { buildWaUrl, parseIndoNum } from '../utils/formatters';

interface DashboardMappingViewProps {
  data: DashboardData | null;
  loading: boolean;
  onUpdateFilter: (kecamatan: string, kemitraan: string) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export function DashboardMappingView({
  data,
  loading,
  onUpdateFilter,
  onRequestConfirm,
}: DashboardMappingViewProps) {
  const [selectedKec, setSelectedKec] = useState<string>('');
  const [selectedMitra, setSelectedMitra] = useState<string>('');
  const [plasmaSearch, setPlasmaSearch] = useState('');

  const activeKec = selectedKec || data?.filterState.kecamatan || '1. PARANG';
  const activeMitra = selectedMitra || data?.filterState.kemitraan || 'SEMUA';

  const kecOptions = useMemo(() => {
    if (!data) return [];
    const list = data.rekapKecamatan.map((r) => r.nama).filter(Boolean);
    if (data.filterState.kecamatan && !list.includes(data.filterState.kecamatan)) {
      list.unshift(data.filterState.kecamatan);
    }
    return list;
  }, [data]);

  const filteredPlasma = useMemo(() => {
    if (!data) return [];
    const q = plasmaSearch.trim().toLowerCase();
    if (!q) return data.daftarPlasma;
    return data.daftarPlasma.filter((p) =>
      `${p.nama} ${p.kemitraan} ${p.kecamatan} ${p.desa} ${p.kabupaten} ${p.telp}`.toLowerCase().includes(q)
    );
  }, [data, plasmaSearch]);

  const triggerFilterUpdate = (kec: string, mitra: string) => {
    setSelectedKec(kec);
    setSelectedMitra(mitra);
    onRequestConfirm({
      title: 'Perbarui Filter Dashboard di Sheet',
      description:
        'Filter Kecamatan dan Kemitraan akan ditulis ke sel C30:D30 pada sheet DASHBOARD MAPPING PER KECAMATAN untuk memperbarui daftar plasma secara real-time.',
      sheetName: 'DASHBOARD MAPPING PER KECAMATAN',
      details: [`Sel C30 (Kecamatan): ${kec}`, `Sel D30 (Kemitraan): ${mitra}`],
      confirmLabel: 'Terapkan Filter',
      onConfirm: () => onUpdateFilter(kec, mitra),
    });
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!data) return null;

  const maxWilayahPop = Math.max(1, ...data.topWilayah.map((w) => parseIndoNum(w.populasi)));
  const maxMitraPop = Math.max(1, ...data.topKemitraan.map((m) => parseIndoNum(m.populasi)));

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Populasi Mapping</div>
          <div className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.totalPopulasi}
          </div>
          <div className="mt-1 text-xs text-slate-500">Ekor terpetakan aktif</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Plasma</div>
          <div className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.totalPlasma}
          </div>
          <div className="mt-1 text-xs text-slate-500">Kandang / peternak terdaftar</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Kecamatan Aktif</div>
          <div className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
            {data.kpis.kecamatanAktif}
          </div>
          <div className="mt-1 text-xs text-slate-500">Cakupan wilayah operasional</div>
        </div>
      </div>

      {/* Top 5 Wilayah & Kemitraan */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Top 5 Wilayah</h3>
              <p className="text-xs text-slate-500">Klik wilayah untuk memfilter daftar plasma</p>
            </div>
            <MapPin className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-3">
            {data.topWilayah.map((item, idx) => {
              const pct = Math.min(100, Math.round((parseIndoNum(item.populasi) / maxWilayahPop) * 100));
              return (
                <button
                  key={`${item.nama}-${idx}`}
                  type="button"
                  onClick={() => triggerFilterUpdate(item.nama, activeMitra)}
                  className="block w-full text-left group"
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 group-hover:text-blue-600 transition">
                      {item.rank ? `${item.rank}. ` : ''}{item.nama}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.populasi} <span className="text-slate-400">· {item.plasma} plasma</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all group-hover:bg-blue-700"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Top 5 Kemitraan</h3>
              <p className="text-xs text-slate-500">Klik kemitraan untuk memfilter daftar plasma</p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-3">
            {data.topKemitraan.map((item, idx) => {
              const pct = Math.min(100, Math.round((parseIndoNum(item.populasi) / maxMitraPop) * 100));
              return (
                <button
                  key={`${item.nama}-${idx}`}
                  type="button"
                  onClick={() => triggerFilterUpdate(activeKec, item.nama)}
                  className="block w-full text-left group"
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 group-hover:text-emerald-700 transition">
                      {item.rank ? `${item.rank}. ` : ''}{item.nama}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.populasi} <span className="text-slate-400">· {item.plasma} plasma</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all group-hover:bg-emerald-700"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Filter Bar + Plasma Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:items-end">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Kecamatan (C30)
              </label>
              <select
                value={activeKec}
                onChange={(e) => setSelectedKec(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none sm:w-48"
              >
                {kecOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Kemitraan (D30)
              </label>
              <select
                value={activeMitra}
                onChange={(e) => setSelectedMitra(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none sm:w-48"
              >
                {data.daftarKemitraan.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => triggerFilterUpdate(activeKec, activeMitra)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Filter className="h-4 w-4" />
              Sinkronkan Filter
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {(data.filterState.ringkasanPlasma || data.filterState.ringkasanPopulasi) && (
              <div className="text-xs font-medium text-slate-600 tabular-nums">
                {data.filterState.ringkasanPlasma}
                {data.filterState.ringkasanPlasma && data.filterState.ringkasanPopulasi ? ' · ' : ''}
                {data.filterState.ringkasanPopulasi}
              </div>
            )}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={plasmaSearch}
                onChange={(e) => setPlasmaSearch(e.target.value)}
                placeholder="Cari plasma / desa / mitra..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none sm:w-56"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">Nama Plasma</th>
                <th className="px-4 py-3 text-right">Populasi</th>
                <th className="px-4 py-3">Kemitraan</th>
                <th className="px-4 py-3">Wilayah</th>
                <th className="px-4 py-3">Kontak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPlasma.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    Tidak ada plasma yang cocok dengan filter atau pencarian saat ini.
                  </td>
                </tr>
              ) : (
                filteredPlasma.map((p, idx) => (
                  <tr key={`${p.no}-${p.nama}-${idx}`} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">{p.no || idx + 1}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.nama}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-800 tabular-nums">{p.populasi}</td>
                    <td className="px-4 py-3 text-slate-700">{p.kemitraan || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {[p.desa, p.kecamatan, p.kabupaten].filter(Boolean).join(' · ') || '-'}
                    </td>
                    <td className="px-4 py-3">
                      {p.telp && p.telp !== '-' ? (
                        <a
                          href={buildWaUrl(p.telp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {p.telp}
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rekap Kecamatan & Kemitraan */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900">Rekap Per Kecamatan</h3>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Kecamatan</th>
                  <th className="px-4 py-2.5 text-right">Populasi</th>
                  <th className="px-4 py-2.5 text-right">Plasma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rekapKecamatan.map((r, i) => (
                  <tr
                    key={`${r.nama}-${i}`}
                    onClick={() => triggerFilterUpdate(r.nama, activeMitra)}
                    className="cursor-pointer hover:bg-blue-50/50 transition"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-800">{r.nama}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">{r.populasi}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">{r.plasma}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900">Rekap Per Kemitraan</h3>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Kemitraan</th>
                  <th className="px-4 py-2.5 text-right">Populasi</th>
                  <th className="px-4 py-2.5 text-right">Plasma</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rekapKemitraan.map((r, i) => (
                  <tr
                    key={`${r.nama}-${i}`}
                    onClick={() => triggerFilterUpdate(activeKec, r.nama)}
                    className="cursor-pointer hover:bg-emerald-50/50 transition"
                  >
                    <td className="px-4 py-2.5 font-medium text-slate-800">{r.nama}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">{r.populasi}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">{r.plasma}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
