import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Copy,
  Edit3,
  MessageCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ConfirmActionRequest,
  WeeklyPlanBlock,
  WeeklyPlanConfig,
  WeeklyPlanMap,
} from '../types/mgt';
import {
  WP_DAYS_ID,
  WP_QUICK_ACTIVITIES,
  WP_TEAM,
  addDaysIso,
  buildWaUrl,
  formatIndoFullDate,
  formatIndoShortDate,
  getMondayOfWeekIso,
} from '../utils/formatters';

interface WeeklyPlanViewProps {
  config: WeeklyPlanConfig | null;
  planMap: WeeklyPlanMap;
  weekStart: string;
  loading: boolean;
  onChangeWeek: (mondayIso: string) => void;
  onSaveWeek: (
    weekStartIso: string,
    entries: Array<{
      hari: string;
      tanggal: string;
      role: string;
      nama: string;
      ringkasan: string;
      items: WeeklyPlanBlock[];
    }>
  ) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
  onToast: (msg: string) => void;
}

export function WeeklyPlanView({
  config,
  planMap,
  weekStart,
  loading,
  onChangeWeek,
  onSaveWeek,
  onRequestConfirm,
  onToast,
}: WeeklyPlanViewProps) {
  const [localMap, setLocalMap] = useState<WeeklyPlanMap>({});
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'TS' | 'SS' | 'ET' | 'PH'>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'daily'>('grid');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [editorTarget, setEditorTarget] = useState<{ dayIdx: number; dateIso: string; personName: string } | null>(
    null
  );
  const [editorBlocks, setEditorBlocks] = useState<WeeklyPlanBlock[]>([]);
  const [copyToDayIdx, setCopyToDayIdx] = useState<number>(1);

  useEffect(() => {
    setLocalMap(planMap || {});
  }, [planMap]);

  const weekDates = useMemo(() => {
    return WP_DAYS_ID.map((dayName, idx) => ({
      idx,
      dayName,
      dateIso: addDaysIso(weekStart, idx),
    }));
  }, [weekStart]);

  const visibleTeam = useMemo(() => {
    return WP_TEAM.filter((p) => roleFilter === 'ALL' || p.role === roleFilter);
  }, [roleFilter]);

  const activeDay = weekDates[activeDayIdx] || weekDates[0];

  const openEditor = (dayIdx: number, dateIso: string, personName: string) => {
    const existing = localMap[dateIso]?.[personName] || [];
    setEditorTarget({ dayIdx, dateIso, personName });
    setEditorBlocks(
      existing.length > 0
        ? existing.map((b) => ({ tujuan: b.tujuan, kegiatan: [...b.kegiatan] }))
        : [{ tujuan: '', kegiatan: [] }]
    );
    setCopyToDayIdx((dayIdx + 1) % 6);
  };

  const applyEditor = () => {
    if (!editorTarget) return;
    const cleaned = editorBlocks
      .map((b) => ({
        tujuan: b.tujuan.trim(),
        kegiatan: b.kegiatan.map((k) => k.trim()).filter(Boolean),
      }))
      .filter((b) => b.tujuan || b.kegiatan.length > 0);

    setLocalMap((prev) => ({
      ...prev,
      [editorTarget.dateIso]: {
        ...(prev[editorTarget.dateIso] || {}),
        [editorTarget.personName]: cleaned,
      },
    }));
    setEditorTarget(null);
  };

  const handleCopyDay = () => {
    if (!editorTarget) return;
    const targetDate = weekDates[copyToDayIdx]?.dateIso;
    if (!targetDate) return;
    const cleaned = editorBlocks
      .map((b) => ({ tujuan: b.tujuan.trim(), kegiatan: b.kegiatan.map((k) => k.trim()).filter(Boolean) }))
      .filter((b) => b.tujuan || b.kegiatan.length > 0);
    setLocalMap((prev) => ({
      ...prev,
      [targetDate]: {
        ...(prev[targetDate] || {}),
        [editorTarget.personName]: cleaned,
      },
    }));
    onToast(`Plan ${editorTarget.personName} disalin ke ${WP_DAYS_ID[copyToDayIdx]}`);
  };

  const loadSampleDay = () => {
    const dateIso = activeDay.dateIso;
    setLocalMap((prev) => ({
      ...prev,
      [dateIso]: {
        ...(prev[dateIso] || {}),
        Huda: [{ tujuan: 'Flok Binaan 1', kegiatan: ['Monitor FI dan brooding', 'Update BW'] }],
        Bayu: [{ tujuan: 'Flok Binaan 2', kegiatan: ['Nekropsi', 'Monitor culling'] }],
        Bram: [{ tujuan: 'Flok Binaan 3', kegiatan: ['Ceklist H-2', 'Monitor kualitas sekam'] }],
      },
    }));
    onToast(`Contoh plan harian dimuat untuk ${activeDay.dayName}`);
  };

  const waDailyText = useMemo(() => {
    const lines = [
      `*PLAN KERJA HARIAN — ${activeDay.dayName.toUpperCase()}, ${formatIndoFullDate(activeDay.dateIso)}*`,
      '',
    ];
    WP_TEAM.forEach((p) => {
      const blocks = localMap[activeDay.dateIso]?.[p.name] || [];
      if (!blocks.length) return;
      lines.push(`*${p.name} (${p.role})*`);
      blocks.forEach((b, idx) => {
        lines.push(`${idx + 1}. ${b.tujuan || '-'}${b.kegiatan.length ? `: ${b.kegiatan.join(', ')}` : ''}`);
      });
      lines.push('');
    });
    return lines.join('\n').trim();
  }, [activeDay, localMap]);

  const handleSaveWeekClick = () => {
    const entries: Array<{
      hari: string;
      tanggal: string;
      role: string;
      nama: string;
      ringkasan: string;
      items: WeeklyPlanBlock[];
    }> = [];

    weekDates.forEach((d) => {
      WP_TEAM.forEach((p) => {
        const items = localMap[d.dateIso]?.[p.name] || [];
        if (!items.length) return;
        const ringkasan = items
          .map((b) => `${b.tujuan}${b.kegiatan.length ? ` (${b.kegiatan.join(', ')})` : ''}`)
          .join(' | ');
        entries.push({
          hari: d.dayName,
          tanggal: d.dateIso,
          role: p.role,
          nama: p.name,
          ringkasan,
          items,
        });
      });
    });

    onRequestConfirm({
      title: `Simpan Plan Mingguan (${formatIndoShortDate(weekStart)})`,
      description:
        'Seluruh jadwal pekan ini akan disimpan ke sheet PLAN_HARIAN_MINGGUAN (menggantikan entri lama pada minggu mulai yang sama).',
      sheetName: 'PLAN_HARIAN_MINGGUAN',
      details: [
        `Minggu Mulai (Senin): ${weekStart}`,
        `Jumlah jadwal terisi: ${entries.length} sel personel-hari`,
      ],
      onConfirm: () => onSaveWeek(weekStart, entries),
    });
  };

  const handleCopyWa = async () => {
    try {
      await navigator.clipboard.writeText(waDailyText);
      onToast('Format WhatsApp berhasil disalin.');
    } catch {
      onToast('Gagal menyalin otomatis. Salin manual dari pratinjau.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={weekStart}
              onChange={(e) => {
                if (!e.target.value) return;
                const [y, m, d] = e.target.value.split('-').map(Number);
                onChangeWeek(getMondayOfWeekIso(new Date(y, m - 1, d)));
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
            />
          </div>

          {config?.savedWeeks && config.savedWeeks.length > 0 && (
            <select
              value={weekStart}
              onChange={(e) => onChangeWeek(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value={weekStart}>Pekan: {formatIndoShortDate(weekStart)}</option>
              {config.savedWeeks
                .filter((w) => w !== weekStart)
                .map((w) => (
                  <option key={w} value={w}>
                    Tersimpan: {formatIndoFullDate(w)}
                  </option>
                ))}
            </select>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(['ALL', 'TS', 'SS', 'ET', 'PH'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-md px-2 py-1 font-semibold ${
                  roleFilter === r ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                {r === 'ALL' ? 'Semua' : r}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`rounded-md px-2.5 py-1 font-semibold ${
                viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Grid Mingguan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-md px-2.5 py-1 font-semibold ${
                viewMode === 'daily' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              Fokus Harian
            </button>
          </div>
          <button
            type="button"
            onClick={loadSampleDay}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Contoh Hari
          </button>
          <button
            type="button"
            onClick={handleSaveWeekClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Pekan ke Sheet
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-xs font-medium text-slate-500">Memuat data jadwal dari Google Sheets...</div>
      )}

      {/* Grid or Daily */}
      {viewMode === 'grid' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 w-36">Personel</th>
                {weekDates.map((d) => (
                  <th
                    key={d.dateIso}
                    onClick={() => setActiveDayIdx(d.idx)}
                    className={`cursor-pointer px-3 py-3 transition ${
                      activeDayIdx === d.idx ? 'bg-blue-50 text-blue-700' : ''
                    }`}
                  >
                    <div>{d.dayName}</div>
                    <div className="font-mono text-[10px] font-normal text-slate-500">
                      {formatIndoShortDate(d.dateIso)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTeam.map((person) => (
                <tr key={person.name}>
                  <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-slate-100">
                    <div className="font-semibold text-slate-900">{person.name}</div>
                    <div className="text-[10px] font-semibold text-slate-400">{person.role}</div>
                  </td>
                  {weekDates.map((d) => {
                    const blocks = localMap[d.dateIso]?.[person.name] || [];
                    return (
                      <td key={d.dateIso} className="align-top p-2 border-r border-slate-100 last:border-r-0">
                        <button
                          type="button"
                          onClick={() => openEditor(d.idx, d.dateIso, person.name)}
                          className={`min-h-[68px] w-full rounded-lg border p-2 text-left transition ${
                            blocks.length
                              ? 'border-blue-200 bg-blue-50/40 hover:border-blue-400'
                              : 'border-dashed border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                          }`}
                        >
                          {blocks.length === 0 ? (
                            <span className="text-[11px] text-slate-400">+ Isi plan</span>
                          ) : (
                            <div className="space-y-1.5">
                              {blocks.map((b, i) => (
                                <div key={i} className="text-[11px]">
                                  <div className="font-semibold text-slate-900">{b.tujuan || '-'}</div>
                                  {b.kegiatan.length > 0 && (
                                    <div className="text-slate-600 line-clamp-2">{b.kegiatan.join(', ')}</div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {weekDates.map((d) => (
              <button
                key={d.dateIso}
                type="button"
                onClick={() => setActiveDayIdx(d.idx)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activeDayIdx === d.idx
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {d.dayName} ({formatIndoShortDate(d.dateIso)})
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTeam.map((person) => {
              const blocks = localMap[activeDay.dateIso]?.[person.name] || [];
              return (
                <div key={person.name} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-display text-sm font-bold text-slate-900">{person.name}</div>
                      <div className="text-[11px] text-slate-500">{person.role}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditor(activeDay.idx, activeDay.dateIso, person.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                  </div>
                  {blocks.length === 0 ? (
                    <div className="text-xs text-slate-400">Belum ada plan pada hari ini.</div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {blocks.map((b, i) => (
                        <div key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                          <div className="font-semibold text-slate-900">{b.tujuan}</div>
                          {b.kegiatan.length > 0 && (
                            <div className="mt-0.5 text-slate-600">{b.kegiatan.join(' · ')}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live WA Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Pratinjau Laporan WA · {activeDay.dayName}, {formatIndoFullDate(activeDay.dateIso)}
            </h3>
            <p className="text-xs text-slate-500">Pilih header hari pada tabel untuk mengganti hari laporan WA</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWa}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Teks
            </button>
            <a
              href={buildWaUrl('', waDailyText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Kirim WA
            </a>
          </div>
        </div>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-700">
          {waDailyText}
        </pre>
      </section>

      {/* Cell Editor Modal */}
      {editorTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Plan {editorTarget.personName} · {WP_DAYS_ID[editorTarget.dayIdx]}
                </h3>
                <p className="text-xs text-slate-500">{formatIndoFullDate(editorTarget.dateIso)}</p>
              </div>
              <button type="button" onClick={() => setEditorTarget(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-4 overflow-y-auto p-5">
              <datalist id="flok-suggestions">
                {(config?.flokSuggestions || []).map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>

              {editorBlocks.map((blk, bIdx) => (
                <div key={bIdx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      list="flok-suggestions"
                      type="text"
                      value={blk.tujuan}
                      onChange={(e) =>
                        setEditorBlocks((prev) =>
                          prev.map((item, idx) => (idx === bIdx ? { ...item, tujuan: e.target.value } : item))
                        )
                      }
                      placeholder="Tujuan / Nama Flok..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditorBlocks((prev) => prev.filter((_, idx) => idx !== bIdx))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={blk.kegiatan.join(', ')}
                    onChange={(e) =>
                      setEditorBlocks((prev) =>
                        prev.map((item, idx) =>
                          idx === bIdx
                            ? {
                                ...item,
                                kegiatan: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }
                            : item
                        )
                      )
                    }
                    placeholder="Kegiatan (pisahkan dengan koma)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                  />

                  <div className="flex flex-wrap gap-1">
                    {WP_QUICK_ACTIVITIES.slice(0, 10).map((act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() =>
                          setEditorBlocks((prev) =>
                            prev.map((item, idx) =>
                              idx === bIdx && !item.kegiatan.includes(act)
                                ? { ...item, kegiatan: [...item.kegiatan, act] }
                                : item
                            )
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:border-blue-300 hover:text-blue-700"
                      >
                        + {act}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setEditorBlocks((prev) => [...prev, { tujuan: '', kegiatan: [] }])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Tujuan Kunjungan
              </button>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">Salin ke hari lain:</span>
                <select
                  value={copyToDayIdx}
                  onChange={(e) => setCopyToDayIdx(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                >
                  {WP_DAYS_ID.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCopyDay}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Salin
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 rounded-b-xl">
              <button
                type="button"
                onClick={() => setEditorTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={applyEditor}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Terapkan ke Grid
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
