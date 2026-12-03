import { useMemo, useState } from 'react';
import { Edit3, LayoutGrid, Search, Table2, X } from 'lucide-react';
import type { ConfirmActionRequest, PlanCiData, PlanCiItem } from '../types/mgt';
import { fmtId, parseIndoNum } from '../utils/formatters';

interface PlanCiViewProps {
  data: PlanCiData | null;
  loading: boolean;
  onUpdateRow: (rowNumber: number, ipColIndex: number, changes: Record<string, string>) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

const EDIT_FIELDS: Array<{ key: keyof PlanCiItem; label: string }> = [
  { key: 'siklus', label: 'Siklus' },
  { key: 'tglRencana', label: 'Tgl Rencana' },
  { key: 'grade', label: 'Grade' },
  { key: 'ip', label: 'Point IP' },
  { key: 'flok', label: 'Nama Flok' },
  { key: 'box', label: 'Box' },
  { key: 'doc', label: 'DOC' },
  { key: 'feed', label: 'Feed' },
  { key: 'ts', label: 'TS' },
  { key: 'density', label: 'Density' },
  { key: 'kelistrikan', label: 'Kelistrikan' },
  { key: 'perkandangan', label: 'Perkandangan' },
];

export function PlanCiView({ data, loading, onUpdateRow, onRequestConfirm }: PlanCiViewProps) {
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [hideEmpty, setHideEmpty] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [editingItem, setEditingItem] = useState<PlanCiItem | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const weeks = useMemo(() => data?.weeks || [], [data]);

  const filteredWeeks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return weeks.map((w) => {
      const items = w.items.filter((it) => {
        if (hideEmpty && !it.flok) return false;
        if (gradeFilter !== 'ALL' && it.grade.toUpperCase() !== gradeFilter) return false;
        if (q) {
          const hay = `${it.flok} ${it.ts} ${it.doc} ${it.feed} ${it.tglRencana} ${it.grade}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return { ...w, items };
    });
  }, [weeks, search, gradeFilter, hideEmpty]);

  const summary = useMemo(() => {
    let flokCount = 0;
    let totalBox = 0;
    let gradeA = 0;
    let gradeB = 0;
    let gradeC = 0;
    filteredWeeks.forEach((w) => {
      w.items.forEach((it) => {
        if (!it.flok) return;
        flokCount++;
        totalBox += parseIndoNum(it.box);
        const g = it.grade.toUpperCase();
        if (g === 'A') gradeA++;
        else if (g === 'B') gradeB++;
        else if (g === 'C') gradeC++;
      });
    });
    return { flokCount, totalBox, gradeA, gradeB, gradeC };
  }, [filteredWeeks]);

  const openEditor = (item: PlanCiItem) => {
    setEditingItem(item);
    const nextDraft: Record<string, string> = {};
    EDIT_FIELDS.forEach((f) => {
      nextDraft[f.key] = String(item[f.key] ?? '');
    });
    setDraft(nextDraft);
  };

  const handleSaveEdit = () => {
    if (!editingItem || !data) return;
    const changes: Record<string, string> = {};
    const details: string[] = [];
    EDIT_FIELDS.forEach((f) => {
      const oldVal = String(editingItem[f.key] ?? '').trim();
      const newVal = String(draft[f.key] ?? '').trim();
      if (oldVal !== newVal) {
        changes[f.key] = newVal;
        details.push(`${f.label}: "${oldVal || '-'}" → "${newVal || '-'}"`);
      }
    });
    if (Object.keys(changes).length === 0) {
      setEditingItem(null);
      return;
    }

    const targetRow = editingItem.rowNumber;
    const ipCol = data.ipColIndex;
    setEditingItem(null);
    onRequestConfirm({
      title: `Perbarui Plan CI Baris #${targetRow}`,
      description: 'Hanya kolom yang diubah yang akan dikirim ke Google Sheets sehingga rumus (fx) pada kolom lain tetap terjaga.',
      sheetName: 'PLAN CI DES 26',
      details,
      onConfirm: () => onUpdateRow(targetRow, ipCol, changes),
    });
  };

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Flok Rencana</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(summary.flokCount)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{filteredWeeks.length} blok minggu</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Box Rencana</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(summary.totalBox)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Est. {fmtId(summary.totalBox * 100)} ekor</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Grade A / B / C</div>
          <div className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums">
            <span className="text-emerald-700">{summary.gradeA}</span>
            <span className="text-slate-300"> / </span>
            <span className="text-blue-700">{summary.gradeB}</span>
            <span className="text-slate-300"> / </span>
            <span className="text-amber-700">{summary.gradeC}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Distribusi kualitas flok</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Kolom Point IP</div>
          <div className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums">
            Indeks #{data.ipColIndex + 1}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Terdeteksi otomatis dari header</div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari flok, TS, DOC, feed..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(['ALL', 'A', 'B', 'C'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  gradeFilter === g ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                {g === 'ALL' ? 'Semua' : `Grade ${g}`}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => setHideEmpty(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Sembunyikan baris kosong
          </label>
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

      {/* Weekly Blocks */}
      <div className="space-y-5">
        {filteredWeeks.map((week, wIdx) => (
          <section key={`${week.title}-${wIdx}`} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">{week.title}</h3>
                <p className="text-xs text-slate-500">
                  {[week.kodeMinggu, week.fluktuasi ? `Fluktuasi ${week.fluktuasi}` : '']
                    .filter(Boolean)
                    .join(' · ') || `${week.items.length} baris`}
                </p>
              </div>
              <div className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                Total Box: {week.totalBox || '0'}
              </div>
            </div>

            {week.items.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-slate-400">
                Tidak ada jadwal flok pada minggu ini yang cocok dengan filter.
              </div>
            ) : viewMode === 'table' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Tgl Rencana</th>
                      <th className="px-3 py-2.5">Flok</th>
                      <th className="px-3 py-2.5">Grade</th>
                      <th className="px-3 py-2.5 text-right">Point IP</th>
                      <th className="px-3 py-2.5 text-right">Box</th>
                      <th className="px-3 py-2.5">DOC · Feed</th>
                      <th className="px-3 py-2.5">TS</th>
                      <th className="px-3 py-2.5">Kesiapan</th>
                      <th className="px-3 py-2.5 text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {week.items.map((item) => (
                      <tr key={item.rowNumber} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-600">{item.tglRencana || '-'}</td>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">{item.flok || '-'}</td>
                        <td className="px-3 py-2.5 font-bold text-slate-800">{item.grade || '-'}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-800 tabular-nums">{item.ip || '-'}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {item.box || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {[item.doc, item.feed].filter(Boolean).join(' · ') || '-'}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-700">{item.ts || '-'}</td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {[
                            item.density ? `Dens ${item.density}` : '',
                            item.kelistrikan && item.kelistrikan !== '-' ? `Listrik: ${item.kelistrikan}` : '',
                            item.perkandangan && item.perkandangan !== '-' ? `Kandang: ${item.perkandangan}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ') || '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right">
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
            ) : (
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {week.items.map((item) => (
                  <div
                    key={item.rowNumber}
                    className="rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-sm font-bold text-slate-900">{item.flok || '(Kosong)'}</div>
                        <div className="text-xs text-slate-500">
                          {item.tglRencana || '-'} · TS {item.ts || '-'} · Grade {item.grade || '-'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-mono tabular-nums text-slate-700">
                      <span>Box: {item.box || '-'}</span>
                      <span>IP: {item.ip || '-'}</span>
                      <span>{[item.doc, item.feed].filter(Boolean).join('/') || '-'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Edit Plan CI · Baris #{editingItem.rowNumber}
                </h3>
                <p className="text-xs text-slate-500">Label fx menandakan sel berisi rumus Google Sheets</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid max-h-[65vh] grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
              {EDIT_FIELDS.map((f) => {
                const isFx = editingItem.hasFormula[f.key];
                return (
                  <div key={f.key}>
                    <label className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>{f.label}</span>
                      {isFx && <span className="font-mono text-[10px] font-bold text-amber-600">fx</span>}
                    </label>
                    <input
                      type="text"
                      value={draft[f.key] ?? ''}
                      onChange={(e) => setDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 rounded-b-xl">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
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
