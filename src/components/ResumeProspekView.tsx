import { useMemo, useState } from 'react';
import { ArrowUpRight, LayoutGrid, MessageCircle, Search, Table2 } from 'lucide-react';
import type { ResumeProspekData } from '../types/mgt';
import { buildWaUrl, fmtId } from '../utils/formatters';

interface ResumeProspekViewProps {
  data: ResumeProspekData | null;
  loading: boolean;
  onJumpToTsProfile: (tsKey: string) => void;
}

export function ResumeProspekView({ data, loading, onJumpToTsProfile }: ResumeProspekViewProps) {
  const [tsFilter, setTsFilter] = useState('');
  const [search, setSearch] = useState('');
  const [minatOnly, setMinatOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const filteredTs = useMemo(() => {
    if (!data) return [];
    return data.tsRows.filter((r) => !tsFilter || r.tsKey === tsFilter);
  }, [data, tsFilter]);

  const filteredDetails = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.detailItems.filter((it) => {
      if (tsFilter && it.tsKey !== tsFilter) return false;
      if (minatOnly && it.minatNum < 30) return false;
      if (q && !`${it.namaFlok} ${it.tsRaw} ${it.alamat} ${it.kemitraan} ${it.keluhKesah}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, tsFilter, search, minatOnly]);

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  const totalProspek = data.totalRow?.totalProspek ?? data.tsRows.reduce((a, b) => a + b.totalProspek, 0);
  const totalPotensial = data.totalRow?.prospekPotensial ?? data.tsRows.reduce((a, b) => a + b.prospekPotensial, 0);
  const totalPop = data.totalRow?.totalPopulasi ?? data.tsRows.reduce((a, b) => a + b.totalPopulasi, 0);
  const avgMinat =
    data.totalRow?.rataMinatPct ??
    (data.tsRows.length ? data.tsRows.reduce((a, b) => a + b.rataMinatPct, 0) / data.tsRows.length : 0);

  const maxTsProspek = Math.max(1, ...data.tsRows.map((r) => r.totalProspek));
  const weeklyTotals = data.weekHeaders.map((_, wIdx) =>
    data.matrixRows.reduce((acc, r) => acc + (r.counts[wIdx] || 0), 0)
  );
  const maxWeekVal = Math.max(1, ...weeklyTotals);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Prospek</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(totalProspek)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{data.tsRows.length} TS tercatat</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Prospek Potensial</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
            {fmtId(totalPotensial)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Kandidat prioritas</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Rata-rata Minat</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-blue-700 tabular-nums">
            {fmtId(avgMinat, 1)}%
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Indeks ketertarikan gabung</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Populasi Prospek</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(totalPop)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Potensi ekor masuk</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Perbandingan Prospek per TS</h3>
              <p className="text-xs text-slate-500">Klik baris TS untuk memfilter detail prospek</p>
            </div>
            {tsFilter && (
              <button
                type="button"
                onClick={() => setTsFilter('')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset TS
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {data.tsRows.map((row) => {
              const pct = Math.min(100, Math.round((row.totalProspek / maxTsProspek) * 100));
              const isAct = tsFilter === row.tsKey;
              return (
                <div
                  key={row.tsRaw}
                  onClick={() => setTsFilter((prev) => (prev === row.tsKey ? '' : row.tsKey))}
                  className={`cursor-pointer rounded-lg px-2.5 py-2 transition ${
                    isAct
                      ? 'bg-blue-50 ring-1 ring-blue-500'
                      : 'hover:bg-slate-50 border border-transparent hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`truncate font-semibold ${isAct ? 'text-blue-800' : 'text-slate-800'}`}>
                        {row.tsRaw}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToTsProfile(row.tsKey);
                        }}
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-blue-600 hover:underline"
                        title="Buka Profil 360° TS"
                      >
                        360°
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="shrink-0 font-mono text-slate-600 tabular-nums">
                      {row.totalProspekDisp} prospek · Minat {row.rataMinatDisp}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${isAct ? 'bg-emerald-600' : 'bg-blue-600'}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-display text-sm font-bold text-slate-900 mb-3">Tren Prospek Mingguan</h3>
          {data.weekHeaders.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">Matriks mingguan belum tersedia di sheet.</div>
          ) : (
            <div className="flex h-44 items-end gap-2 overflow-x-auto pt-4">
              {data.weekHeaders.map((wh, idx) => {
                const val = weeklyTotals[idx] || 0;
                const hPct = Math.max(8, Math.round((val / maxWeekVal) * 100));
                return (
                  <div key={`${wh}-${idx}`} className="flex flex-1 min-w-[38px] flex-col items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums">{val}</span>
                    <div className="flex h-28 w-full items-end justify-center">
                      <div
                        className="w-7 rounded-t-md bg-emerald-600/85"
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="truncate max-w-[52px] text-[10px] text-slate-500">{wh}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Filters & TS Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <select
            value={tsFilter}
            onChange={(e) => setTsFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">Semua TS</option>
            {data.tsRows.map((r) => (
              <option key={r.tsKey} value={r.tsKey}>
                {r.tsRaw}
              </option>
            ))}
          </select>
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari flok, alamat, kemitraan..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={minatOnly}
              onChange={(e) => setMinatOnly(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            Minat ≥ 30%
          </label>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Kartu TS
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabel Rekap
          </button>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTs.map((row) => {
            const isAct = tsFilter === row.tsKey;
            return (
              <div
                key={row.tsRaw}
                className={`rounded-xl border p-4 space-y-3 transition ${
                  isAct ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900">{row.tsRaw}</h4>
                    <p className="text-xs text-slate-500">
                      Kontribusi {row.kontribusiDisp} · Freq {row.freqPerMingguDisp}/mgg
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTsFilter((prev) => (prev === row.tsKey ? '' : row.tsKey))}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        isAct
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isAct ? 'Terfilter' : 'Filter'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToTsProfile(row.tsKey)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      360°
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Prospek</div>
                    <div className="font-mono font-bold text-slate-900">{row.totalProspekDisp}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Potensial</div>
                    <div className="font-mono font-bold text-emerald-700">{row.prospekPotensialDisp}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Minat</div>
                    <div className="font-mono font-bold text-blue-700">{row.rataMinatDisp}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Nama TS</th>
                <th className="px-4 py-2.5 text-right">Total Prospek</th>
                <th className="px-4 py-2.5 text-right">Freq/Mgg</th>
                <th className="px-4 py-2.5 text-right">Rata Minat</th>
                <th className="px-4 py-2.5 text-right">Potensial</th>
                <th className="px-4 py-2.5 text-right">Total Populasi</th>
                <th className="px-4 py-2.5 text-right">Kontribusi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTs.map((r) => (
                <tr
                  key={r.tsRaw}
                  onClick={() => setTsFilter((prev) => (prev === r.tsKey ? '' : r.tsKey))}
                  className={`cursor-pointer transition ${
                    tsFilter === r.tsKey ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{r.tsRaw}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.totalProspekDisp}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.freqPerMingguDisp}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.rataMinatDisp}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    {r.prospekPotensialDisp}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.totalPopulasiDisp}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.kontribusiDisp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Heatmap Matrix */}
      {data.matrixRows.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900">Matriks Frekuensi Mingguan</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">TS</th>
                  {data.weekHeaders.map((wh, idx) => (
                    <th key={idx} className="px-3 py-2.5 text-center whitespace-nowrap">
                      {wh}
                    </th>
                  ))}
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.matrixRows.map((mr) => (
                  <tr
                    key={mr.tsRaw}
                    onClick={() => setTsFilter((prev) => (prev === mr.tsKey ? '' : mr.tsKey))}
                    className={`cursor-pointer transition ${
                      tsFilter === mr.tsKey ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold text-slate-800 whitespace-nowrap">{mr.tsRaw}</td>
                    {mr.counts.map((c, idx) => (
                      <td
                        key={idx}
                        className={`px-3 py-2 text-center font-mono tabular-nums ${
                          c >= 3
                            ? 'bg-emerald-100 font-bold text-emerald-900'
                            : c >= 1
                              ? 'bg-blue-50 font-semibold text-blue-800'
                              : 'text-slate-300'
                        }`}
                      >
                        {c}
                      </td>
                    ))}
                    <td className="px-4 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">{mr.sum}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detail Prospek List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Detail Prospek ({fmtId(filteredDetails.length)} entri)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDetails.slice(0, 60).map((item) => (
            <div key={item.rowNumber} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-display text-sm font-bold text-slate-900">{item.namaFlok}</div>
                  <div className="text-xs text-slate-500">
                    TS {item.tsRaw || '-'} · {item.tglProspek} · Kunj. {item.kunjungan}
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-blue-700 tabular-nums">{item.minat}</span>
              </div>
              <div className="text-xs text-slate-600">
                {item.alamat} · Pop {item.populasiDisp} · {item.kemitraan}
              </div>
              {item.keluhKesah && item.keluhKesah !== '-' && (
                <p className="text-xs text-slate-500 line-clamp-2">{item.keluhKesah}</p>
              )}
              {item.nomorHp && item.nomorHp !== '-' && (
                <a
                  href={buildWaUrl(item.nomorHp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {item.nomorHp}
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
