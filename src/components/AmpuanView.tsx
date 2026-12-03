import { useMemo, useState } from 'react';
import { ArrowUpDown, Edit3, LayoutGrid, Search, Table2, X } from 'lucide-react';
import type { AmpuanData, AmpuanItem, ConfirmActionRequest } from '../types/mgt';
import { fmtId } from '../utils/formatters';

interface AmpuanViewProps {
  data: AmpuanData | null;
  loading: boolean;
  onUpdateRow: (
    rowNumber: number,
    blockIndex: number,
    changes: { namaFlok?: string; populasi?: string; grade?: string }
  ) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

const GRADE_COLORS: Record<string, string> = {
  A: '#059669',
  B: '#2563eb',
  C: '#d97706',
  BIDIKAN: '#7c3aed',
};

export function AmpuanView({ data, loading, onUpdateRow, onRequestConfirm }: AmpuanViewProps) {
  const [search, setSearch] = useState('');
  const [tsFilter, setTsFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [sortCol, setSortCol] = useState<'ts' | 'namaFlok' | 'populasi' | 'grade'>('ts');
  const [sortAsc, setSortAsc] = useState(true);
  const [editing, setEditing] = useState<AmpuanItem | null>(null);
  const [draft, setDraft] = useState({ namaFlok: '', populasi: '', grade: '' });

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.items.filter((it) => {
      if (tsFilter && it.ts !== tsFilter) return false;
      if (gradeFilter && it.grade !== gradeFilter) return false;
      if (q && !`${it.namaFlok} ${it.ts} ${it.grade}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, search, tsFilter, gradeFilter]);

  const sortedItems = useMemo(() => {
    const arr = [...filteredItems];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortCol === 'populasi') cmp = a.populasi - b.populasi;
      else cmp = String(a[sortCol] || '').localeCompare(String(b[sortCol] || ''));
      return sortAsc ? cmp : -cmp;
    });
    return arr;
  }, [filteredItems, sortCol, sortAsc]);

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  const gradeEntries = Object.entries(data.summary.gradeCounts).sort((a, b) => b[1] - a[1]);
  const totalGraded = gradeEntries.reduce((acc, [, v]) => acc + v, 0);
  const maxTsPop = Math.max(1, ...data.tsSections.map((s) => s.calcTotalPop));

  const openEditor = (item: AmpuanItem) => {
    setEditing(item);
    setDraft({
      namaFlok: item.namaFlok,
      populasi: item.hasPop ? String(item.populasi) : '',
      grade: item.grade,
    });
  };

  const handleSave = () => {
    if (!editing) return;
    const changes: { namaFlok?: string; populasi?: string; grade?: string } = {};
    const details: string[] = [];
    if (draft.namaFlok.trim() !== editing.namaFlok) {
      changes.namaFlok = draft.namaFlok.trim();
      details.push(`Nama Flok: "${editing.namaFlok}" → "${changes.namaFlok}"`);
    }
    const oldPop = editing.hasPop ? String(editing.populasi) : '';
    if (draft.populasi.trim() !== oldPop) {
      changes.populasi = draft.populasi.trim();
      details.push(`Populasi: "${oldPop || '-'}" → "${changes.populasi || '-'}"`);
    }
    if (draft.grade.trim().toUpperCase() !== editing.grade) {
      changes.grade = draft.grade.trim().toUpperCase();
      details.push(`Grade: "${editing.grade || '-'}" → "${changes.grade || '-'}"`);
    }
    if (!details.length) {
      setEditing(null);
      return;
    }
    const target = editing;
    setEditing(null);
    onRequestConfirm({
      title: `Perbarui Flok Ampuan (${target.ts})`,
      description: `Data baris #${target.rowNumber} blok ${target.blockIndex + 1} pada range AV36:BG129 akan disimpan ke Google Sheets.`,
      sheetName: 'AMPUAN',
      details,
      onConfirm: () => onUpdateRow(target.rowNumber, target.blockIndex, changes),
    });
  };

  const toggleSort = (col: typeof sortCol) => {
    if (sortCol === col) setSortAsc((v) => !v);
    else {
      setSortCol(col);
      setSortAsc(col !== 'populasi');
    }
  };

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Populasi Ampuan</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(data.summary.totalPopulasi)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Range {data.rangeLabel}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Flok · Aktif</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(data.summary.totalData)}{' '}
            <span className="text-base font-semibold text-slate-400">/ {fmtId(data.summary.flokAktifPop)}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Flok terdata · memiliki populasi</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total TS Aktif</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(data.summary.totalTs)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Blok binaan TS</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Flok Bidikan</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(data.summary.bidikanCount)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Grade kosong diabaikan</div>
        </div>
      </div>

      {/* TS Population & Grade Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Populasi Ampuan per TS</h3>
              <p className="text-xs text-slate-500">Klik baris TS untuk memfilter daftar flok</p>
            </div>
            {tsFilter && (
              <button
                type="button"
                onClick={() => setTsFilter('')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset TS ({tsFilter})
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {data.tsSections.map((sec) => {
              const pct = Math.min(100, Math.round((sec.calcTotalPop / maxTsPop) * 100));
              const isAct = tsFilter === sec.ts;
              return (
                <button
                  key={`${sec.ts}-${sec.headerRow}`}
                  type="button"
                  onClick={() => setTsFilter((prev) => (prev === sec.ts ? '' : sec.ts))}
                  className={`block w-full rounded-lg px-2.5 py-2 text-left transition ${
                    isAct
                      ? 'bg-blue-50 ring-1 ring-blue-500'
                      : 'hover:bg-slate-50 border border-transparent hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-baseline justify-between text-xs">
                    <span className={`font-semibold ${isAct ? 'text-blue-800' : 'text-slate-800'}`}>{sec.ts}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {fmtId(sec.calcTotalPop)} ekor · {sec.items.length} flok
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${isAct ? 'bg-emerald-600' : 'bg-blue-600'}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Distribusi Grade</h3>
              <p className="text-xs text-slate-500">Klik segmen untuk filter</p>
            </div>
            {gradeFilter && (
              <button
                type="button"
                onClick={() => setGradeFilter('')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          {gradeEntries.length === 0 ? (
            <div className="text-xs text-slate-400">Belum ada grade terisi.</div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col xl:flex-row">
              {(() => {
                const r = 38;
                const circ = 2 * Math.PI * r;
                let off = 0;
                return (
                  <svg width="94" height="94" viewBox="0 0 96 96" className="shrink-0 -rotate-90 mx-auto">
                    <circle cx="48" cy="48" r={r} fill="transparent" stroke="#f1f5f9" strokeWidth="12" />
                    {gradeEntries.map(([grade, count]) => {
                      const dash = totalGraded ? (count / totalGraded) * circ : 0;
                      const cur = off;
                      off += dash;
                      const color = GRADE_COLORS[grade] || '#475569';
                      const isAct = gradeFilter === grade;
                      return (
                        <circle
                          key={grade}
                          cx="48"
                          cy="48"
                          r={r}
                          fill="transparent"
                          stroke={color}
                          strokeWidth={isAct ? 15 : 12}
                          strokeDasharray={`${dash.toFixed(2)} ${circ.toFixed(2)}`}
                          strokeDashoffset={(-cur).toFixed(2)}
                          onClick={() => setGradeFilter((prev) => (prev === grade ? '' : grade))}
                          className="cursor-pointer transition-all hover:opacity-85"
                        />
                      );
                    })}
                    <g className="rotate-90 origin-center">
                      <text x="48" y="46" textAnchor="middle" className="fill-slate-900 font-display text-[13px] font-extrabold">
                        {totalGraded}
                      </text>
                      <text x="48" y="59" textAnchor="middle" className="fill-slate-500 text-[8px] font-semibold">
                        FLOK
                      </text>
                    </g>
                  </svg>
                );
              })()}
              <div className="flex-1 space-y-1.5">
                {gradeEntries.map(([grade, count]) => {
                  const pct = totalGraded ? Math.round((count / totalGraded) * 100) : 0;
                  const color = GRADE_COLORS[grade] || '#475569';
                  const isAct = gradeFilter === grade;
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setGradeFilter((prev) => (prev === grade ? '' : grade))}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-xs transition ${
                        isAct ? 'bg-blue-50 font-bold text-blue-800 ring-1 ring-blue-500' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-semibold">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                        Grade {grade}
                      </span>
                      <span className="font-mono tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama flok / TS..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={tsFilter}
            onChange={(e) => setTsFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">Semua TS</option>
            {data.tsSections.map((s) => (
              <option key={s.ts} value={s.ts}>
                {s.ts}
              </option>
            ))}
          </select>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">Semua Grade</option>
            {gradeEntries.map(([g]) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid TS
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabel Gabungan
          </button>
        </div>
      </div>

      {/* Content */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {data.tsSections
            .filter((sec) => !tsFilter || sec.ts === tsFilter)
            .map((sec) => {
              const secItems = filteredItems.filter((it) => it.ts === sec.ts);
              return (
                <section key={`${sec.ts}-${sec.headerRow}`} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                    <div>
                      <h4 className="font-display text-sm font-bold text-slate-900">{sec.ts}</h4>
                      <div className="text-[11px] text-slate-500">
                        {secItems.length} flok · {fmtId(sec.calcTotalPop)} ekor
                      </div>
                    </div>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {secItems.map((item) => (
                      <div
                        key={`${item.rowNumber}-${item.blockIndex}`}
                        className="flex items-center justify-between gap-2 px-4 py-2 text-xs hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-800">
                            {item.no ? `${item.no}. ` : ''}{item.namaFlok}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {item.hasPop ? fmtId(item.populasi) : '-'} ekor
                            {item.grade ? ` · Grade ${item.grade}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditor(item)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Edit flok"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">
                    <button type="button" onClick={() => toggleSort('ts')} className="inline-flex items-center gap-1">
                      TS <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-2.5">
                    <button type="button" onClick={() => toggleSort('namaFlok')} className="inline-flex items-center gap-1">
                      Nama Flok <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => toggleSort('populasi')} className="inline-flex items-center gap-1">
                      Populasi <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-2.5">
                    <button type="button" onClick={() => toggleSort('grade')} className="inline-flex items-center gap-1">
                      Grade <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedItems.map((item) => (
                  <tr key={`${item.rowNumber}-${item.blockIndex}`} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-600">{item.ts}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{item.namaFlok}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-800 tabular-nums">
                      {item.hasPop ? fmtId(item.populasi) : '-'}
                    </td>
                    <td className="px-4 py-2.5 font-bold text-slate-700">{item.grade || '-'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Edit Flok Ampuan</h3>
                <p className="text-xs text-slate-500">
                  {editing.ts} · Baris #{editing.rowNumber}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Nama Flok</span>
                  {editing.hasFormula.namaFlok && <span className="font-mono text-amber-600">fx</span>}
                </label>
                <input
                  type="text"
                  value={draft.namaFlok}
                  onChange={(e) => setDraft((p) => ({ ...p, namaFlok: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Populasi</span>
                  {editing.hasFormula.populasi && <span className="font-mono text-amber-600">fx</span>}
                </label>
                <input
                  type="number"
                  value={draft.populasi}
                  onChange={(e) => setDraft((p) => ({ ...p, populasi: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Grade (A / B / C / BIDIKAN)</span>
                  {editing.hasFormula.grade && <span className="font-mono text-amber-600">fx</span>}
                </label>
                <input
                  type="text"
                  value={draft.grade}
                  onChange={(e) => setDraft((p) => ({ ...p, grade: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 rounded-b-xl">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Lanjut Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
