import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, MessageCircle, Target, TrendingUp, X } from 'lucide-react';
import type { ConfirmActionRequest, PerfRow, TsProfileBundle } from '../types/mgt';
import {
  buildWaUrl,
  fmtId,
  getIpTier,
  normalizeFlokMatchKey,
  parseIndoNum,
} from '../utils/formatters';

interface TsProfileViewProps {
  bundle: TsProfileBundle | null;
  loading: boolean;
  initialTs?: string;
  onUpdatePoac: (rowNumber: number, isChecked: boolean, progresVal: string | number) => Promise<void>;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

type SubTab = 'ringkasan' | 'performa' | 'planci' | 'ampuan' | 'poac' | 'prospek';

export function TsProfileView({
  bundle,
  loading,
  initialTs,
  onUpdatePoac,
  onRequestConfirm,
}: TsProfileViewProps) {
  const [selectedTs, setSelectedTs] = useState(initialTs || 'BRAM');
  const [subTab, setSubTab] = useState<SubTab>('ringkasan');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [perfStatusFilter, setPerfStatusFilter] = useState<'ALL' | 'AKTIF' | 'CLOSING'>('ALL');
  const [ampuanGradeFilter, setAmpuanGradeFilter] = useState<string>('');
  const [drawerRow, setDrawerRow] = useState<PerfRow | null>(null);

  useEffect(() => {
    if (initialTs) {
      setSelectedTs(initialTs);
    } else if (bundle?.tsList.length && !bundle.tsList.includes(selectedTs)) {
      setSelectedTs(bundle.tsList[0]);
    }
  }, [initialTs, bundle, selectedTs]);

  const perfColIdx = useMemo(() => {
    const headers = bundle?.perf.headers || [];
    const find = (kws: string[], fb: number) => {
      for (const kw of kws) {
        const i = headers.findIndex((h) => h.trim().toUpperCase().includes(kw));
        if (i !== -1) return i;
      }
      return fb;
    };
    return {
      pop: find(['POPULASI', 'POP'], 4),
      dh: find(['DH', 'DEP'], 8),
      bw: find(['BW', 'ABW'], 10),
      fcr: find(['FCR'], 12),
      ip: find(['EST IP', 'IP'], 16),
    };
  }, [bundle]);

  const tsData = useMemo(() => {
    if (!bundle) return null;
    const key = selectedTs;
    const fullName = bundle.tsFullNames[key] || key;

    const perfRows = bundle.perf.rows.filter((r) => r.ts === key);
    const ampuanItems = bundle.ampuan.items.filter((it) => it.tsKey === key);
    const ampuanTotalPop = ampuanItems.reduce((a, b) => a + (b.populasi || 0), 0);
    const ampuanFlokKeys = new Set(ampuanItems.map((it) => normalizeFlokMatchKey(it.namaFlok)).filter(Boolean));
    const perfFlokKeys = new Set(perfRows.map((r) => normalizeFlokMatchKey(r.cells[1])).filter(Boolean));

    const planWeeks = bundle.planCi.weeks.map((w) => {
      const items = w.items.filter((it) => it.tsKey === key && it.flok);
      const boxSum = items.reduce((a, b) => a + parseIndoNum(b.box), 0);
      const estEkor = boxSum * 100;
      const pctOfAmpuan = ampuanTotalPop > 0 ? (estEkor / ampuanTotalPop) * 100 : 0;
      return {
        title: w.title,
        kodeMinggu: w.kodeMinggu,
        items,
        boxSum,
        estEkor,
        pctOfAmpuan,
        achieved: pctOfAmpuan >= 17,
      };
    });

    const poacRows = bundle.poac.rows.filter((r) => {
      const fk = normalizeFlokMatchKey(r.effectiveFlok);
      if (!fk) return false;
      return ampuanFlokKeys.has(fk) || perfFlokKeys.has(fk);
    });

    const prospekSummary = bundle.resumeProspek.tsRows.find((r) => r.tsKey === key) || null;
    const prospekDetails = bundle.resumeProspek.detailItems.filter((d) => d.tsKey === key);

    // Monthly performance aggregation
    const monthMap = new Map<string, { label: string; ipSum: number; ipCnt: number; fcrSum: number; fcrCnt: number; floks: number }>();
    perfRows.forEach((r) => {
      const mk = r.bulanKey || '0000-00';
      const ml = r.bulanLabel || 'Lainnya';
      const prev = monthMap.get(mk) || { label: ml, ipSum: 0, ipCnt: 0, fcrSum: 0, fcrCnt: 0, floks: 0 };
      prev.floks++;
      if (r.ipNum > 0) {
        prev.ipSum += r.ipNum;
        prev.ipCnt++;
      }
      const fcr = parseIndoNum(r.rawCells[perfColIdx.fcr] !== '' ? r.rawCells[perfColIdx.fcr] : r.cells[perfColIdx.fcr]);
      if (fcr > 0) {
        prev.fcrSum += fcr;
        prev.fcrCnt++;
      }
      monthMap.set(mk, prev);
    });
    const monthly = Array.from(monthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => ({
        key: k,
        label: v.label,
        avgIp: v.ipCnt ? v.ipSum / v.ipCnt : 0,
        avgFcr: v.fcrCnt ? v.fcrSum / v.fcrCnt : 0,
        floks: v.floks,
      }));

    const validIps = perfRows.map((r) => r.ipNum).filter((n) => n > 0);
    const avgIp = validIps.length ? validIps.reduce((a, b) => a + b, 0) / validIps.length : 0;
    const under375 = validIps.filter((n) => n < 375).length;
    const poacDone = poacRows.filter((r) => r.checked).length;

    return {
      key,
      fullName,
      perfRows,
      ampuanItems,
      ampuanTotalPop,
      planWeeks,
      poacRows,
      poacDone,
      prospekSummary,
      prospekDetails,
      monthly,
      avgIp,
      under375,
    };
  }, [bundle, selectedTs, perfColIdx]);

  if (loading && !bundle) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!bundle || !tsData) return null;

  const raporWaText = [
    `*RAPOR TS 360° — ${tsData.fullName} (${tsData.key})*`,
    `• Rata-rata IP (PERF 26): *${fmtId(tsData.avgIp, 0)}* (${tsData.perfRows.length} flok, ${tsData.under375} di bawah 375)`,
    `• Populasi Ampuan: *${fmtId(tsData.ampuanTotalPop)} ekor* (${tsData.ampuanItems.length} flok)`,
    `• Progres POAC: *${tsData.poacDone}/${tsData.poacRows.length}* selesai`,
    `• Prospek TS: *${tsData.prospekSummary?.totalProspekDisp || tsData.prospekDetails.length}* (Minat ${tsData.prospekSummary?.rataMinatDisp || '-'})`,
  ].join('\n');

  const maxMonthlyIp = Math.max(420, ...tsData.monthly.map((m) => m.avgIp));

  return (
    <div className="space-y-5">
      {/* TS Switcher Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900">{tsData.fullName}</h2>
            <p className="text-xs text-slate-500">
              Profil Lintas-Sheet · PERF 26 · PLAN CI · AMPUAN · POAC · RESUME PROSPEK
            </p>
          </div>
          <a
            href={buildWaUrl('', raporWaText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Kirim Rapor TS via WA
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          {bundle.tsList.map((ts) => (
            <button
              key={ts}
              type="button"
              onClick={() => {
                setSelectedTs(ts);
                setMonthFilter('');
                setAmpuanGradeFilter('');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedTs === ts
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {ts}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Rata-rata Est IP</div>
          <div className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${getIpTier(tsData.avgIp).textClass}`}>
            {tsData.avgIp > 0 ? fmtId(tsData.avgIp, 0) : '-'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {tsData.perfRows.length} flok · {tsData.under375} IP &lt; 375
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Populasi Ampuan</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {fmtId(tsData.ampuanTotalPop)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {tsData.ampuanItems.length} flok · Target CI 17% = {fmtId(Math.round(tsData.ampuanTotalPop * 0.17))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">POAC Binaan</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {tsData.poacDone}/{tsData.poacRows.length}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Item selesai</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Prospek TS</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-blue-700 tabular-nums">
            {tsData.prospekSummary?.totalProspekDisp || fmtId(tsData.prospekDetails.length)}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Minat {tsData.prospekSummary?.rataMinatDisp || '-'} · Potensial {tsData.prospekSummary?.prospekPotensialDisp || '0'}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            ['ringkasan', 'Ringkasan & Bulanan'],
            ['performa', `Performa Flok (${tsData.perfRows.length})`],
            ['planci', 'Plan CI & Target 17%'],
            ['ampuan', `Ampuan (${tsData.ampuanItems.length})`],
            ['poac', `POAC (${tsData.poacRows.length})`],
            ['prospek', `Prospek (${tsData.prospekDetails.length})`],
          ] as Array<[SubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              subTab === id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Sub-tab: Ringkasan & Bulanan */}
      {subTab === 'ringkasan' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">Tren Est IP Bulanan</h3>
                <p className="text-[11px] text-slate-500">Klik bulan untuk memfilter tab Performa Flok</p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  className={`rounded-md p-1 ${chartType === 'bar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400'}`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('line')}
                  className={`rounded-md p-1 ${chartType === 'line' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400'}`}
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {tsData.monthly.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">Belum ada data performa bulanan untuk TS ini.</div>
            ) : (
              <svg viewBox={`0 0 ${Math.max(360, tsData.monthly.length * 64)} 190`} className="h-48 w-full">
                {chartType === 'bar' ? (
                  tsData.monthly.map((m, idx) => {
                    const x = 20 + idx * 64;
                    const h = Math.max(8, Math.round((m.avgIp / maxMonthlyIp) * 125));
                    const y = 148 - h;
                    const isSel = monthFilter === m.key;
                    return (
                      <g
                        key={m.key}
                        onClick={() => {
                          setMonthFilter((prev) => (prev === m.key ? '' : m.key));
                          setSubTab('performa');
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={x}
                          y={y}
                          width={36}
                          height={h}
                          rx={5}
                          fill={getIpTier(m.avgIp).accentHex}
                          stroke={isSel ? '#0f172a' : 'none'}
                          strokeWidth={isSel ? 2 : 0}
                        />
                        <text x={x + 18} y={y - 5} textAnchor="middle" className="fill-slate-700 text-[10px] font-mono">
                          {fmtId(m.avgIp, 0)}
                        </text>
                        <text x={x + 18} y={168} textAnchor="middle" className="fill-slate-500 text-[9px]">
                          {m.label.slice(0, 7)}
                        </text>
                      </g>
                    );
                  })
                ) : (
                  <>
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.5"
                      points={tsData.monthly
                        .map((m, idx) => `${38 + idx * 64},${148 - Math.round((m.avgIp / maxMonthlyIp) * 125)}`)
                        .join(' ')}
                    />
                    {tsData.monthly.map((m, idx) => {
                      const cx = 38 + idx * 64;
                      const cy = 148 - Math.round((m.avgIp / maxMonthlyIp) * 125);
                      return (
                        <g
                          key={m.key}
                          onClick={() => {
                            setMonthFilter((prev) => (prev === m.key ? '' : m.key));
                            setSubTab('performa');
                          }}
                          className="cursor-pointer"
                        >
                          <circle cx={cx} cy={cy} r={5} fill="#2563eb" stroke="#fff" strokeWidth="2" />
                          <text x={cx} y={cy - 8} textAnchor="middle" className="fill-slate-700 text-[10px] font-mono">
                            {fmtId(m.avgIp, 0)}
                          </text>
                          <text x={cx} y={168} textAnchor="middle" className="fill-slate-500 text-[9px]">
                            {m.label.slice(0, 7)}
                          </text>
                        </g>
                      );
                    })}
                  </>
                )}
              </svg>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-bold text-slate-900">Rekap Bulanan TS {tsData.key}</h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Bulan</th>
                  <th className="px-4 py-2.5 text-right">Flok</th>
                  <th className="px-4 py-2.5 text-right">Rata IP</th>
                  <th className="px-4 py-2.5 text-right">Rata FCR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tsData.monthly.map((m) => (
                  <tr
                    key={m.key}
                    onClick={() => {
                      setMonthFilter((prev) => (prev === m.key ? '' : m.key));
                      setSubTab('performa');
                    }}
                    className={`cursor-pointer transition ${
                      monthFilter === m.key ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{m.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{m.floks}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${getIpTier(m.avgIp).textClass}`}>
                      {m.avgIp > 0 ? fmtId(m.avgIp, 0) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {m.avgFcr > 0 ? fmtId(m.avgFcr, 2) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* Sub-tab: Performa Flok */}
      {subTab === 'performa' && (() => {
        const perfFiltered = tsData.perfRows.filter((r) => {
          if (monthFilter && (r.bulanKey || '0000-00') !== monthFilter) return false;
          if (perfStatusFilter === 'AKTIF' && r.status.toUpperCase().includes('CLOS')) return false;
          if (perfStatusFilter === 'CLOSING' && !r.status.toUpperCase().includes('CLOS')) return false;
          return true;
        });
        const monthLbl = tsData.monthly.find((m) => m.key === monthFilter)?.label || monthFilter;
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                {(['ALL', 'AKTIF', 'CLOSING'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPerfStatusFilter(st)}
                    className={`rounded-md px-3 py-1 font-semibold ${
                      perfStatusFilter === st ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua' : st === 'AKTIF' ? 'Aktif' : 'Closing'}
                  </button>
                ))}
              </div>
              {monthFilter && (
                <button
                  type="button"
                  onClick={() => setMonthFilter('')}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                >
                  Bulan: {monthLbl}
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Nama Flok</th>
                    <th className="px-4 py-2.5">Bulan</th>
                    <th className="px-4 py-2.5">DOC · Pakan</th>
                    <th className="px-4 py-2.5 text-right">FCR</th>
                    <th className="px-4 py-2.5 text-right">BW</th>
                    <th className="px-4 py-2.5 text-right">DH</th>
                    <th className="px-4 py-2.5 text-right">Est IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {perfFiltered.map((r) => (
                    <tr
                      key={r.rowNumber}
                      onClick={() => setDrawerRow(r)}
                      className={`cursor-pointer ${
                        r.ipNum > 0 && r.ipNum < 375 ? 'bg-rose-50/70 hover:bg-rose-100/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{r.cells[1]}</td>
                      <td className="px-4 py-2.5 text-slate-600">{r.bulanLabel || '-'}</td>
                      <td className="px-4 py-2.5 text-slate-600">{[r.doc, r.pakan].filter(Boolean).join(' · ') || '-'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.cells[perfColIdx.fcr] || '-'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.cells[perfColIdx.bw] || '-'}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.cells[perfColIdx.dh] || '-'}</td>
                      <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${getIpTier(r.ipNum).textClass}`}>
                        {r.ipNum > 0 ? fmtId(r.ipNum, 0) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Sub-tab: Plan CI & Target 17% */}
      {subTab === 'planci' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {tsData.planWeeks.map((w, idx) => (
            <section key={`${w.title}-${idx}`} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900">{w.title}</h4>
                  <p className="text-xs text-slate-500">
                    {w.items.length} flok · {fmtId(w.boxSum)} box (Est. {fmtId(w.estEkor)} ekor)
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                    w.achieved ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {w.achieved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
                  {fmtId(w.pctOfAmpuan, 1)}% / 17%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${w.achieved ? 'bg-emerald-600' : 'bg-amber-500'}`}
                  style={{ width: `${Math.min(100, Math.round((w.pctOfAmpuan / 17) * 100))}%` }}
                />
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {w.items.length === 0 ? (
                  <div className="py-2 text-slate-400">Belum ada jadwal CI TS ini pada minggu ini.</div>
                ) : (
                  w.items.map((it) => (
                    <div key={it.rowNumber} className="flex items-center justify-between py-1.5">
                      <span className="font-medium text-slate-800">
                        {it.flok} <span className="text-slate-400">· {it.tglRencana}</span>
                      </span>
                      <span className="font-mono text-slate-700 tabular-nums">
                        {it.box} box · Grade {it.grade || '-'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Sub-tab: Ampuan */}
      {subTab === 'ampuan' && (() => {
        const gradeCounts: Record<string, number> = {};
        tsData.ampuanItems.forEach((it) => {
          if (it.grade) gradeCounts[it.grade] = (gradeCounts[it.grade] || 0) + 1;
        });
        const grades = Object.entries(gradeCounts).sort((a, b) => a[0].localeCompare(b[0]));
        const visibleAmp = tsData.ampuanItems.filter(
          (it) => !ampuanGradeFilter || it.grade === ampuanGradeFilter
        );
        return (
          <div className="space-y-3">
            {grades.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAmpuanGradeFilter('')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    !ampuanGradeFilter ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  Semua ({tsData.ampuanItems.length})
                </button>
                {grades.map(([g, cnt]) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setAmpuanGradeFilter((prev) => (prev === g ? '' : g))}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      ampuanGradeFilter === g
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Grade {g}: {cnt}
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">No</th>
                    <th className="px-4 py-2.5">Nama Flok</th>
                    <th className="px-4 py-2.5 text-right">Populasi</th>
                    <th className="px-4 py-2.5">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleAmp.map((it) => (
                    <tr key={`${it.rowNumber}-${it.blockIndex}`} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-slate-500">{it.no || '-'}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{it.namaFlok}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {it.hasPop ? fmtId(it.populasi) : '-'}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-700">{it.grade || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Sub-tab: POAC */}
      {subTab === 'poac' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Flok</th>
                <th className="px-4 py-2.5">Planning</th>
                <th className="px-4 py-2.5">Actuating</th>
                <th className="px-4 py-2.5 text-center">Selesai</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tsData.poacRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                    Tidak ada item POAC yang terhubung dengan flok TS {tsData.key}.
                  </td>
                </tr>
              ) : (
                tsData.poacRows.map((row) => (
                  <tr key={row.rowNumber} className={row.checked ? 'bg-emerald-50/40' : ''}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{row.effectiveFlok}</td>
                    <td className="px-4 py-2.5 text-slate-700">{row.cells[1] || row.effectivePlanning || '-'}</td>
                    <td className="px-4 py-2.5 text-slate-600">{row.cells[3] || '-'}</td>
                    <td className="px-4 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={row.checked}
                        onChange={(e) =>
                          onRequestConfirm({
                            title: `Update POAC (${row.effectiveFlok})`,
                            description: 'Status checklist POAC akan diperbarui pada sheet POAC.',
                            sheetName: 'POAC',
                            details: [`Baris #${row.rowNumber}`, `Status: ${e.target.checked ? 'Selesai' : 'Berjalan'}`],
                            onConfirm: () =>
                              onUpdatePoac(row.rowNumber, e.target.checked, e.target.checked ? 100 : 0),
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{row.cells[7] || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-tab: Prospek */}
      {subTab === 'prospek' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tsData.prospekDetails.length === 0 ? (
            <div className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
              Belum ada detail prospek untuk TS {tsData.key}.
            </div>
          ) : (
            tsData.prospekDetails.map((item) => (
              <div key={item.rowNumber} className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display text-sm font-bold text-slate-900">{item.namaFlok}</div>
                  <span className="font-mono text-xs font-bold text-blue-700">{item.minat}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {item.tglProspek} · Pop {item.populasiDisp} · {item.kemitraan}
                </div>
                <div className="text-xs text-slate-600">{item.alamat}</div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Detail Flok Drawer */}
      {drawerRow && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">{drawerRow.cells[1]}</h3>
                <p className="text-xs text-slate-500">TS {drawerRow.ts} · {drawerRow.bulanLabel}</p>
              </div>
              <button type="button" onClick={() => setDrawerRow(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <dl className="divide-y divide-slate-100">
                {bundle.perf.headers.map((h, i) => (
                  <div key={i} className="flex justify-between gap-3 py-2 text-xs">
                    <dt className="text-slate-500">{h || `Col ${i + 1}`}</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">{drawerRow.cells[i] || '-'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
