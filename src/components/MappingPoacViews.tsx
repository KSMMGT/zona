import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, LayoutGrid, MessageCircle, Save, Search, Table2 } from 'lucide-react';
import type { ConfirmActionRequest, MappingData, PoacData } from '../types/mgt';
import { buildWaUrl, fmtId, parseIndoNum } from '../utils/formatters';

interface MappingViewProps {
  data: MappingData | null;
  loading: boolean;
  onUpdateRow: (headers: string[], rowNumber: number, tglProspek: string, umur: string) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export function MappingView({ data, loading, onUpdateRow, onRequestConfirm }: MappingViewProps) {
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'age28' | 'age14_27' | 'no_date'>('all');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [edits, setEdits] = useState<Record<number, { tgl: string; umur: string }>>({});

  const headers = useMemo(() => data?.headers || [], [data]);
  const rows = useMemo(() => data?.rows || [], [data]);

  const cols = useMemo(() => {
    const find = (kws: string[]) => headers.findIndex((h) => kws.some((k) => h.trim().toUpperCase().includes(k)));
    return {
      tgl: headers.findIndex((h) => h.trim().toUpperCase() === 'TANGGAL PROSPEK TERBARU'),
      umur: headers.findIndex((h) => h.trim().toUpperCase() === 'UMUR'),
      nama: find(['NAMA', 'PLASMA', 'PETERNAK', 'FLOK']),
      telp: find(['TELP', 'HP', 'WA']),
      kec: find(['KECAMATAN', 'ALAMAT']),
      mitra: find(['KEMITRAAN', 'MITRA']),
      pop: find(['POPULASI', 'POP']),
    };
  }, [headers]);

  useEffect(() => {
    if (!data) return;
    const next: Record<number, { tgl: string; umur: string }> = {};
    data.rows.forEach((r) => {
      next[r.rowNumber] = {
        tgl: r.tglIso || (cols.tgl >= 0 ? r.cells[cols.tgl] : ''),
        umur: cols.umur >= 0 ? r.cells[cols.umur] : '',
      };
    });
    setEdits(next);
  }, [data, cols.tgl, cols.umur]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const umurNum = cols.umur >= 0 ? parseIndoNum(r.cells[cols.umur]) : 0;
      const hasDate = Boolean(r.tglIso || (cols.tgl >= 0 && r.cells[cols.tgl]?.trim()));
      if (quickFilter === 'age28' && umurNum < 28) return false;
      if (quickFilter === 'age14_27' && !(umurNum >= 14 && umurNum <= 27)) return false;
      if (quickFilter === 'no_date' && hasDate) return false;
      if (q && !r.cells.join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, quickFilter, cols.umur, cols.tgl]);

  const stats = useMemo(() => {
    let age28 = 0;
    let age14 = 0;
    let noDate = 0;
    rows.forEach((r) => {
      const u = cols.umur >= 0 ? parseIndoNum(r.cells[cols.umur]) : 0;
      if (u >= 28) age28++;
      else if (u >= 14) age14++;
      if (!r.tglIso && !(cols.tgl >= 0 && r.cells[cols.tgl]?.trim())) noDate++;
    });
    return { total: rows.length, age28, age14, noDate };
  }, [rows, cols.umur, cols.tgl]);

  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSave = (rowNumber: number, label: string) => {
    const e = edits[rowNumber];
    if (!e || !data) return;
    onRequestConfirm({
      title: `Update Mapping (${label || `Baris #${rowNumber}`})`,
      description: 'Tanggal Prospek Terbaru dan Umur akan diperbarui pada sheet MAPPING.',
      sheetName: 'MAPPING',
      details: [`Baris #${rowNumber}`, `Tanggal Prospek Terbaru: ${e.tgl || '-'}`, `Umur: ${e.umur || '-'}`],
      onConfirm: () => onUpdateRow(data.headers, rowNumber, e.tgl, e.umur),
    });
  };

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(
          [
            ['all', 'Total Database Mapping', stats.total, 'text-slate-900'],
            ['age28', 'Umur ≥ 28 Hari', stats.age28, 'text-emerald-700'],
            ['age14_27', 'Umur 14–27 Hari', stats.age14, 'text-blue-700'],
            ['no_date', 'Belum Ada Tgl Prospek', stats.noDate, 'text-amber-700'],
          ] as const
        ).map(([key, label, val, color]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setQuickFilter(key);
              setPage(1);
            }}
            className={`rounded-xl border p-4 text-left transition ${
              quickFilter === key
                ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="text-xs font-medium text-slate-500">{label}</div>
            <div className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${color}`}>
              {fmtId(val)}
            </div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, kecamatan, kemitraan..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                ['all', 'Semua'],
                ['age28', 'Umur ≥ 28'],
                ['age14_27', '14–27'],
                ['no_date', 'Belum Tgl'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setQuickFilter(k);
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  quickFilter === k ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabel
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Kartu
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Nama / Flok</th>
                  <th className="px-3 py-2.5">Kemitraan</th>
                  <th className="px-3 py-2.5">Wilayah</th>
                  <th className="px-3 py-2.5 text-right">Populasi</th>
                  <th className="px-3 py-2.5">Kontak</th>
                  <th className="px-3 py-2.5">Tgl Prospek Terbaru</th>
                  <th className="px-3 py-2.5">Umur</th>
                  <th className="px-3 py-2.5 text-right">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageRows.map((row) => {
                  const e = edits[row.rowNumber] || { tgl: '', umur: '' };
                  const nama = cols.nama >= 0 ? row.cells[cols.nama] : row.cells[2] || row.cells[0];
                  const telp = cols.telp >= 0 ? row.cells[cols.telp] : '';
                  return (
                    <tr key={row.rowNumber} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold text-slate-900">{nama || '-'}</td>
                      <td className="px-3 py-2 text-slate-700">{cols.mitra >= 0 ? row.cells[cols.mitra] || '-' : '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{cols.kec >= 0 ? row.cells[cols.kec] || '-' : '-'}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                        {cols.pop >= 0 ? row.cells[cols.pop] || '-' : '-'}
                      </td>
                      <td className="px-3 py-2">
                        {telp && telp !== '-' ? (
                          <a
                            href={buildWaUrl(telp)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {telp}
                          </a>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="date"
                          value={/^\d{4}-\d{2}-\d{2}$/.test(e.tgl) ? e.tgl : ''}
                          onChange={(ev) =>
                            setEdits((prev) => ({
                              ...prev,
                              [row.rowNumber]: { ...e, tgl: ev.target.value },
                            }))
                          }
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          value={e.umur}
                          onChange={(ev) =>
                            setEdits((prev) => ({
                              ...prev,
                              [row.rowNumber]: { ...e, umur: ev.target.value },
                            }))
                          }
                          className="w-16 rounded-md border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleSave(row.rowNumber, nama)}
                          className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Save className="h-3 w-3" />
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pageRows.map((row) => {
            const e = edits[row.rowNumber] || { tgl: '', umur: '' };
            const nama = cols.nama >= 0 ? row.cells[cols.nama] : row.cells[2] || row.cells[0];
            const telp = cols.telp >= 0 ? row.cells[cols.telp] : '';
            return (
              <div key={row.rowNumber} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-slate-900">{nama || '-'}</div>
                    <div className="text-xs text-slate-500">
                      {[cols.mitra >= 0 ? row.cells[cols.mitra] : '', cols.kec >= 0 ? row.cells[cols.kec] : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  {telp && telp !== '-' && (
                    <a
                      href={buildWaUrl(telp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:text-emerald-800"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={/^\d{4}-\d{2}-\d{2}$/.test(e.tgl) ? e.tgl : ''}
                    onChange={(ev) =>
                      setEdits((prev) => ({
                        ...prev,
                        [row.rowNumber]: { ...e, tgl: ev.target.value },
                      }))
                    }
                    className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Umur"
                    value={e.umur}
                    onChange={(ev) =>
                      setEdits((prev) => ({
                        ...prev,
                        [row.rowNumber]: { ...e, umur: ev.target.value },
                      }))
                    }
                    className="rounded-md border border-slate-300 px-2 py-1 font-mono text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSave(row.rowNumber, nama)}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan Perubahan
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>
          Menampilkan {pageRows.length} dari {fmtId(filtered.length)} data (Halaman {safePage} / {totalPages})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// POAC VIEW
// ==========================================
interface PoacViewProps {
  data: PoacData | null;
  loading: boolean;
  onUpdateRow: (rowNumber: number, isChecked: boolean, progresVal: string | number) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export function PoacView({ data, loading, onUpdateRow, onRequestConfirm }: PoacViewProps) {
  const [search, setSearch] = useState('');
  const [flokFilter, setFlokFilter] = useState('');
  const [checkFilter, setCheckFilter] = useState<'all' | 'done' | 'open'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [progDraft, setProgDraft] = useState<Record<number, string>>({});

  const rows = useMemo(() => data?.rows || [], [data]);

  useEffect(() => {
    const next: Record<number, string> = {};
    rows.forEach((r) => {
      next[r.rowNumber] = r.progres === '' ? '' : String(r.progres);
    });
    setProgDraft(next);
  }, [rows]);

  const flokOptions = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.effectiveFlok).filter(Boolean))).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (flokFilter && r.effectiveFlok !== flokFilter) return false;
      if (checkFilter === 'done' && !r.checked) return false;
      if (checkFilter === 'open' && r.checked) return false;
      if (q && !`${r.effectiveFlok} ${r.cells.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, flokFilter, checkFilter]);

  const stats = useMemo(() => {
    const total = rows.length;
    const done = rows.filter((r) => r.checked).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, open: total - done, pct };
  }, [rows]);

  const triggerUpdate = (rowNumber: number, flok: string, nextChecked: boolean, nextProg: string | number) => {
    onRequestConfirm({
      title: `Update POAC · ${flok || `Baris #${rowNumber}`}`,
      description: 'Status checklist dan progres akan disinkronkan langsung ke sheet POAC.',
      sheetName: 'POAC',
      details: [
        `Baris #${rowNumber}`,
        `Checklist (Kolom F): ${nextChecked ? 'Selesai (TRUE)' : 'Belum (FALSE)'}`,
        `Progres (Kolom G): ${nextProg === '' ? '-' : `${nextProg}%`}`,
      ],
      onConfirm: () => onUpdateRow(rowNumber, nextChecked, nextProg),
    });
  };

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckSquare className="h-4 w-4 text-blue-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Penyelesaian POAC Keseluruhan</h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setCheckFilter('done')}
                  className={`font-semibold hover:underline ${checkFilter === 'done' ? 'text-emerald-800 underline' : 'text-emerald-700'}`}
                >
                  {stats.done} selesai
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setCheckFilter('open')}
                  className={`font-semibold hover:underline ${checkFilter === 'open' ? 'text-amber-800 underline' : 'text-amber-700'}`}
                >
                  {stats.open} berjalan
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => setCheckFilter('all')}
                  className={`font-semibold hover:underline ${checkFilter === 'all' ? 'text-slate-900 underline' : 'text-slate-500'}`}
                >
                  {stats.total} total item
                </button>
              </div>
            </div>
          </div>
          <div className="font-display text-xl font-extrabold text-blue-700 tabular-nums">{stats.pct}%</div>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${stats.pct}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari flok, planning, control..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={flokFilter}
            onChange={(e) => setFlokFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">Semua Flok</option>
            {flokOptions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                ['all', 'Semua'],
                ['open', 'Berjalan'],
                ['done', 'Selesai'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCheckFilter(k)}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  checkFilter === k ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabel
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Kartu
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto max-h-[580px]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Flok</th>
                  <th className="px-3 py-2.5">Planning</th>
                  <th className="px-3 py-2.5">Organizing</th>
                  <th className="px-3 py-2.5">Actuating</th>
                  <th className="px-3 py-2.5">Control</th>
                  <th className="px-3 py-2.5 text-center">Cek</th>
                  <th className="px-3 py-2.5">Progres %</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const pVal = progDraft[row.rowNumber] ?? '';
                  return (
                    <tr key={row.rowNumber} className={row.checked ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {row.effectiveFlok}
                        {row.isSubFlok && <span className="ml-1 text-[10px] font-normal text-slate-400">(lanjutan)</span>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{row.cells[1] || row.effectivePlanning || '-'}</td>
                      <td className="px-3 py-2.5 text-slate-600">{row.cells[2] || '-'}</td>
                      <td className="px-3 py-2.5 text-slate-600">{row.cells[3] || '-'}</td>
                      <td className="px-3 py-2.5 text-slate-600">{row.cells[4] || '-'}</td>
                      <td className="px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={row.checked}
                          onChange={(e) =>
                            triggerUpdate(
                              row.rowNumber,
                              row.effectiveFlok,
                              e.target.checked,
                              e.target.checked ? 100 : pVal || 0
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={pVal}
                            onChange={(e) =>
                              setProgDraft((prev) => ({ ...prev, [row.rowNumber]: e.target.value }))
                            }
                            className="w-16 rounded-md border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => triggerUpdate(row.rowNumber, row.effectiveFlok, row.checked, pVal)}
                            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                            title="Simpan progres"
                          >
                            <Save className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-700">{row.cells[7] || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((row) => {
            const pVal = progDraft[row.rowNumber] ?? '';
            return (
              <div
                key={row.rowNumber}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  row.checked ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-slate-900">{row.effectiveFlok}</div>
                    <div className="text-xs text-slate-500">{row.cells[7] || 'Berjalan'}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) =>
                      triggerUpdate(
                        row.rowNumber,
                        row.effectiveFlok,
                        e.target.checked,
                        e.target.checked ? 100 : pVal || 0
                      )
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                </div>
                <div className="space-y-1 text-xs text-slate-600">
                  <div><strong className="text-slate-800">P:</strong> {row.cells[1] || row.effectivePlanning || '-'}</div>
                  <div><strong className="text-slate-800">O:</strong> {row.cells[2] || '-'}</div>
                  <div><strong className="text-slate-800">A:</strong> {row.cells[3] || '-'}</div>
                  <div><strong className="text-slate-800">C:</strong> {row.cells[4] || '-'}</div>
                </div>
                <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={pVal}
                    onChange={(e) => setProgDraft((prev) => ({ ...prev, [row.rowNumber]: e.target.value }))}
                    className="w-20 rounded-md border border-slate-300 px-2 py-1 font-mono text-xs"
                    placeholder="%"
                  />
                  <button
                    type="button"
                    onClick={() => triggerUpdate(row.rowNumber, row.effectiveFlok, row.checked, pVal)}
                    className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Simpan %
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
