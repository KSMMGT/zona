import { useEffect, useState } from 'react';
import { Calculator, Save } from 'lucide-react';
import type { ConfirmActionRequest, EstPerformData } from '../types/mgt';

interface EstPerformViewProps {
  data: EstPerformData | null;
  loading: boolean;
  onSaveRow: (rowNumber: number, vals: { g: string; i: string; n: string; p: string; r: string }) => Promise<void>;
  onSaveNote: (note: {
    pbbhPct: string;
    fiPct: string;
    depl: string;
    ovk: string;
    komposisi: Array<{ rowNumber: number; jenis: string; persen: string }>;
  }) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

export function EstPerformView({
  data,
  loading,
  onSaveRow,
  onSaveNote,
  onRequestConfirm,
}: EstPerformViewProps) {
  const [rowEdits, setRowEdits] = useState<
    Record<number, { g: string; i: string; n: string; p: string; r: string }>
  >({});
  const [noteEdit, setNoteEdit] = useState({
    pbbhPct: '',
    fiPct: '',
    depl: '',
    ovk: '',
    komposisi: [] as Array<{ rowNumber: number; jenis: string; harga: string; persen: string }>,
  });

  useEffect(() => {
    if (!data) return;
    const nextRows: Record<number, { g: string; i: string; n: string; p: string; r: string }> = {};
    data.rows.forEach((r) => {
      nextRows[r.rowNumber] = {
        g: r.rawG === '' ? '' : String(r.rawG),
        i: r.rawI === '' ? '' : String(r.rawI),
        n: r.rawN === '' ? '' : String(r.rawN),
        p: r.rawP === '' ? '' : String(r.rawP),
        r: r.rawR === '' ? '' : String(r.rawR),
      };
    });
    setRowEdits(nextRows);
    setNoteEdit({
      pbbhPct: data.noteData.pbbhPct === '' ? '' : String(data.noteData.pbbhPct),
      fiPct: data.noteData.fiPct === '' ? '' : String(data.noteData.fiPct),
      depl: data.noteData.depl === '' ? '' : String(data.noteData.depl),
      ovk: data.noteData.ovk === '' ? '' : String(data.noteData.ovk),
      komposisi: data.noteData.komposisi.map((k) => ({
        rowNumber: k.rowNumber,
        jenis: k.jenis,
        harga: k.harga,
        persen: k.persen === '' ? '' : String(k.persen),
      })),
    });
  }, [data]);

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  const totalRasio = noteEdit.komposisi.reduce((acc, k) => acc + (Number(k.persen) || 0), 0);

  const handleSaveRowClick = (rowNumber: number) => {
    const vals = rowEdits[rowNumber];
    if (!vals) return;
    onRequestConfirm({
      title: `Simpan Estimasi Baris #${rowNumber}`,
      description: 'Nilai input pada kolom G, I, N, P, R akan ditulis ke sheet HITUNG EST PERFORM dan rumus otomatis dihitung ulang.',
      sheetName: 'HITUNG EST PERFORM',
      details: [
        `G${rowNumber}: ${vals.g || '-'}`,
        `I${rowNumber}: ${vals.i || '-'}`,
        `N${rowNumber}: ${vals.n || '-'}`,
        `P${rowNumber}: ${vals.p || '-'}`,
        `R${rowNumber}: ${vals.r || '-'}`,
      ],
      onConfirm: () => onSaveRow(rowNumber, vals),
    });
  };

  const handleSaveNoteClick = () => {
    onRequestConfirm({
      title: 'Simpan Note & Komposisi Pakan',
      description: 'Parameter K19:K22 dan komposisi pakan I24:K26 akan diperbarui pada sheet HITUNG EST PERFORM.',
      sheetName: 'HITUNG EST PERFORM',
      details: [
        `PBBH % (K19): ${noteEdit.pbbhPct}%`,
        `FI % (K20): ${noteEdit.fiPct}%`,
        `Deplesi (K21): ${noteEdit.depl}`,
        `OVK (K22): ${noteEdit.ovk}`,
        ...noteEdit.komposisi.map((k) => `Baris ${k.rowNumber}: ${k.jenis || '-'} (${k.persen || 0}%)`),
      ],
      onConfirm: () =>
        onSaveNote({
          pbbhPct: noteEdit.pbbhPct,
          fiPct: noteEdit.fiPct,
          depl: noteEdit.depl,
          ovk: noteEdit.ovk,
          komposisi: noteEdit.komposisi.map((k) => ({
            rowNumber: k.rowNumber,
            jenis: k.jenis,
            persen: k.persen,
          })),
        }),
    });
  };

  const editableColMap: Record<number, 'g' | 'i' | 'n' | 'p' | 'r'> = {
    0: 'g',
    2: 'i',
    7: 'n',
    9: 'p',
    11: 'r',
  };

  return (
    <div className="space-y-6">
      {/* Main Est Perform Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-4 w-4 text-blue-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Simulasi Estimasi Performa (G1:S16)</h3>
              <p className="text-xs text-slate-500">Edit kolom G, I, N, P, R lalu simpan untuk menghitung ulang rumus sheet</p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Baris</th>
                {data.headers.map((h, idx) => (
                  <th key={idx} className="whitespace-nowrap px-3 py-2.5">
                    {h || `Col ${idx + 1}`}
                    {editableColMap[idx] ? ' *' : ''}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row) => {
                const edit = rowEdits[row.rowNumber] || { g: '', i: '', n: '', p: '', r: '' };
                return (
                  <tr key={row.rowNumber} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-slate-400 tabular-nums">#{row.rowNumber}</td>
                    {row.cells.map((val, cIdx) => {
                      const field = editableColMap[cIdx];
                      if (field) {
                        return (
                          <td key={cIdx} className="px-2 py-1.5">
                            <input
                              type="number"
                              step="any"
                              value={edit[field]}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [row.rowNumber]: { ...edit, [field]: e.target.value },
                                }))
                              }
                              className="w-20 rounded-md border border-blue-200 bg-blue-50/40 px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none tabular-nums"
                            />
                          </td>
                        );
                      }
                      return (
                        <td key={cIdx} className="whitespace-nowrap px-3 py-2 font-mono text-slate-700 tabular-nums">
                          {val || '-'}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleSaveRowClick(row.rowNumber)}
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
      </section>

      {/* Note & Komposisi Pakan */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">Note Parameter & Komposisi Pakan</h3>
            <p className="text-xs text-slate-500">K19:K22 & I24:K26 · Daftar harga pakan sinkron dari AR2:AS14</p>
          </div>
          <button
            type="button"
            onClick={handleSaveNoteClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Save className="h-3.5 w-3.5" />
            Simpan Parameter & Komposisi
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600">PBBH % (K19)</label>
            <input
              type="number"
              step="any"
              value={noteEdit.pbbhPct}
              onChange={(e) => setNoteEdit((p) => ({ ...p, pbbhPct: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">FI % (K20)</label>
            <input
              type="number"
              step="any"
              value={noteEdit.fiPct}
              onChange={(e) => setNoteEdit((p) => ({ ...p, fiPct: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Deplesi (K21)</label>
            <input
              type="number"
              step="any"
              value={noteEdit.depl}
              onChange={(e) => setNoteEdit((p) => ({ ...p, depl: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">OVK (K22)</label>
            <input
              type="number"
              step="any"
              value={noteEdit.ovk}
              onChange={(e) => setNoteEdit((p) => ({ ...p, ovk: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">Komposisi Pakan (I24:K26)</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                Math.abs(totalRasio - 100) < 0.01 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              Total Rasio: {totalRasio}%
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {noteEdit.komposisi.map((item, idx) => (
              <div key={item.rowNumber} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>Pakan #{idx + 1} (Baris {item.rowNumber})</span>
                  <span className="font-mono text-slate-600">{item.harga || '-'}</span>
                </div>
                <select
                  value={item.jenis}
                  onChange={(e) => {
                    const selected = data.feedOptions.find((f) => f.nama === e.target.value);
                    setNoteEdit((prev) => ({
                      ...prev,
                      komposisi: prev.komposisi.map((k) =>
                        k.rowNumber === item.rowNumber
                          ? { ...k, jenis: e.target.value, harga: selected?.harga || k.harga }
                          : k
                      ),
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                >
                  <option value="">-- Pilih Jenis Pakan --</option>
                  {data.feedOptions.map((f) => (
                    <option key={f.nama} value={f.nama}>
                      {f.nama} ({f.harga})
                    </option>
                  ))}
                  {item.jenis && !data.feedOptions.some((f) => f.nama === item.jenis) && (
                    <option value={item.jenis}>{item.jenis}</option>
                  )}
                </select>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Rasio (%)</span>
                  <input
                    type="number"
                    step="any"
                    value={item.persen}
                    onChange={(e) =>
                      setNoteEdit((prev) => ({
                        ...prev,
                        komposisi: prev.komposisi.map((k) =>
                          k.rowNumber === item.rowNumber ? { ...k, persen: e.target.value } : k
                        ),
                      }))
                    }
                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
