import { useMemo, useState } from 'react';
import {
  BarChart3,
  LayoutGrid,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { PerfData, PerfRow } from '../types/mgt';
import { buildWaUrl, fmtId, getIpTier, parseIndoNum } from '../utils/formatters';

interface Perf26ViewProps {
  data: PerfData | null;
  loading: boolean;
}

type MetricKey = 'ip' | 'fcr' | 'bw' | 'dh';

export function Perf26View({ data, loading }: Perf26ViewProps) {
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [chartType, setChartType] = useState<'bar' | 'line'>('bar');
  const [metric, setMetric] = useState<MetricKey>('ip');
  const [catBy, setCatBy] = useState<'ts' | 'doc' | 'pakan' | 'status'>('ts');
  const [donutHover, setDonutHover] = useState<{ label: string; count: number; pct: number } | null>(null);
  const [selectedRow, setSelectedRow] = useState<PerfRow | null>(null);

  const [fBulan, setFBulan] = useState('');
  const [fTs, setFTs] = useState('');
  const [fPh, setFPh] = useState('');
  const [fDoc, setFDoc] = useState('');
  const [fPakan, setFPakan] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fIpRank, setFIpRank] = useState('');

  const headers = useMemo(() => data?.headers || [], [data]);
  const rows = useMemo(() => data?.rows || [], [data]);

  const colIdx = useMemo(() => {
    const find = (kws: string[], fallback: number) => {
      for (const kw of kws) {
        const idx = headers.findIndex((h) => h.trim().toUpperCase().includes(kw));
        if (idx !== -1) return idx;
      }
      return fallback;
    };
    return {
      flok: 1,
      pop: find(['POPULASI', 'POP'], 4),
      dh: find(['DH', 'DEP'], 8),
      bw: find(['BW', 'ABW'], 10),
      fcr: find(['FCR'], 12),
      ip: find(['EST IP', 'IP'], 16),
      umur: find(['UMUR'], 7),
    };
  }, [headers]);

  const filterOptions = useMemo(() => {
    const bulanMap = new Map<string, string>();
    const tsSet = new Set<string>();
    const phSet = new Set<string>();
    const docSet = new Set<string>();
    const pakanSet = new Set<string>();
    const statusSet = new Set<string>();

    rows.forEach((r) => {
      if (r.bulanKey) bulanMap.set(r.bulanKey, r.bulanLabel || r.bulanKey);
      if (r.ts) tsSet.add(r.ts);
      if (r.ph) phSet.add(r.ph);
      if (r.doc) docSet.add(r.doc);
      if (r.pakan) pakanSet.add(r.pakan);
      if (r.status) statusSet.add(r.status);
    });

    return {
      bulan: Array.from(bulanMap.entries()).sort((a, b) => a[0].localeCompare(b[0])),
      ts: Array.from(tsSet).sort(),
      ph: Array.from(phSet).sort(),
      doc: Array.from(docSet).sort(),
      pakan: Array.from(pakanSet).sort(),
      status: Array.from(statusSet).sort(),
    };
  }, [rows]);

  const applyRowFilter = (exclude?: 'cat' | 'ip') => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (fBulan && r.bulanKey !== fBulan) return false;
      if (!(exclude === 'cat' && catBy === 'ts') && fTs && r.ts !== fTs) return false;
      if (fPh && r.ph !== fPh) return false;
      if (!(exclude === 'cat' && catBy === 'doc') && fDoc && r.doc !== fDoc) return false;
      if (!(exclude === 'cat' && catBy === 'pakan') && fPakan && r.pakan !== fPakan) return false;
      if (!(exclude === 'cat' && catBy === 'status') && fStatus && r.status !== fStatus) return false;
      if (exclude !== 'ip' && fIpRank) {
        const tier = getIpTier(r.ipNum);
        if (fIpRank === 'under_375') {
          if (!(r.ipNum > 0 && r.ipNum < 375)) return false;
        } else if (tier.key !== fIpRank) {
          return false;
        }
      }
      if (q) {
        const hay = `${r.cells.join(' ')} ${r.ts} ${r.ph} ${r.doc} ${r.pakan} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const filtered = useMemo(
    () => applyRowFilter(),
    [rows, search, fBulan, fTs, fPh, fDoc, fPakan, fStatus, fIpRank, catBy]
  );

  const catSourceRows = useMemo(
    () => applyRowFilter('cat'),
    [rows, search, fBulan, fTs, fPh, fDoc, fPakan, fStatus, fIpRank, catBy]
  );

  const getCellNum = (r: PerfRow, idx: number): number => {
    const raw = r.rawCells[idx];
    if (typeof raw === 'number' && !isNaN(raw)) return raw;
    return parseIndoNum(r.cells[idx]);
  };

  const getMetricValue = (r: PerfRow, m: MetricKey): number => {
    if (m === 'ip') return r.ipNum > 0 ? r.ipNum : getCellNum(r, colIdx.ip);
    if (m === 'fcr') return getCellNum(r, colIdx.fcr);
    if (m === 'bw') return getCellNum(r, colIdx.bw);
    let dh = getCellNum(r, colIdx.dh);
    if (dh > 0 && dh <= 1.2) dh *= 100;
    return dh;
  };

  const stats = useMemo(() => {
    let ipSum = 0;
    let ipCnt = 0;
    let fcrSum = 0;
    let fcrCnt = 0;
    let bwSum = 0;
    let bwCnt = 0;
    let dhSum = 0;
    let dhCnt = 0;
    let popSum = 0;
    let under375 = 0;
    const grades = { ip_400: 0, ip_375_399: 0, ip_350_374: 0, ip_under_350: 0 };

    filtered.forEach((r) => {
      const ip = getMetricValue(r, 'ip');
      const fcr = getMetricValue(r, 'fcr');
      const bw = getMetricValue(r, 'bw');
      const dh = getMetricValue(r, 'dh');
      const pop = getCellNum(r, colIdx.pop);
      if (pop > 0) popSum += pop;
      if (ip > 0) {
        ipSum += ip;
        ipCnt++;
        if (ip < 375) under375++;
        const t = getIpTier(ip).key;
        if (t in grades) grades[t as keyof typeof grades]++;
      }
      if (fcr > 0) {
        fcrSum += fcr;
        fcrCnt++;
      }
      if (bw > 0) {
        bwSum += bw;
        bwCnt++;
      }
      if (dh > 0) {
        dhSum += dh;
        dhCnt++;
      }
    });

    return {
      count: filtered.length,
      popSum,
      avgIp: ipCnt ? ipSum / ipCnt : 0,
      avgFcr: fcrCnt ? fcrSum / fcrCnt : 0,
      avgBw: bwCnt ? bwSum / bwCnt : 0,
      avgDh: dhCnt ? dhSum / dhCnt : 0,
      under375,
      grades,
      gradeTotal: grades.ip_400 + grades.ip_375_399 + grades.ip_350_374 + grades.ip_under_350,
    };
  }, [filtered, colIdx]);

  const activeCategoryValue =
    catBy === 'ts' ? fTs : catBy === 'doc' ? fDoc : catBy === 'pakan' ? fPakan : fStatus;

  const toggleCategoryFilter = (name: string) => {
    if (!name || name === '(Kosong)') return;
    if (catBy === 'ts') setFTs((prev) => (prev === name ? '' : name));
    else if (catBy === 'doc') setFDoc((prev) => (prev === name ? '' : name));
    else if (catBy === 'pakan') setFPakan((prev) => (prev === name ? '' : name));
    else setFStatus((prev) => (prev === name ? '' : name));
  };

  const toggleIpGradeFilter = (key: string) => {
    setFIpRank((prev) => (prev === key ? '' : key));
  };

  const categoryBars = useMemo(() => {
    const map = new Map<string, { sum: number; cnt: number; fcrSum: number; fcrCnt: number }>();
    catSourceRows.forEach((r) => {
      const rawKey =
        catBy === 'ts' ? r.ts : catBy === 'doc' ? r.doc : catBy === 'pakan' ? r.pakan : r.status;
      const k = rawKey || '(Kosong)';
      const val = getMetricValue(r, metric);
      if (val <= 0) return;
      const prev = map.get(k) || { sum: 0, cnt: 0, fcrSum: 0, fcrCnt: 0 };
      prev.sum += val;
      prev.cnt += 1;
      const fcrVal = getMetricValue(r, 'fcr');
      if (fcrVal > 0) {
        prev.fcrSum += fcrVal;
        prev.fcrCnt += 1;
      }
      map.set(k, prev);
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({
        name,
        avg: v.sum / v.cnt,
        avgFcr: v.fcrCnt ? v.fcrSum / v.fcrCnt : 0,
        count: v.cnt,
      }))
      .sort((a, b) => (metric === 'fcr' ? a.avg - b.avg : b.avg - a.avg))
      .slice(0, 12);
  }, [catSourceRows, catBy, metric]);

  const chartSeries = useMemo(() => {
    return filtered
      .map((r) => ({ label: r.cells[1] || `#${r.rowNumber}`, val: getMetricValue(r, metric), row: r }))
      .filter((x) => x.val > 0)
      .slice(0, 24);
  }, [filtered, metric]);

  const ipRankLabels: Record<string, string> = {
    ip_400: 'IP ≥ 400 (Istimewa)',
    ip_375_399: 'IP 375–399 (Baik)',
    under_375: 'IP < 375 (Perhatian)',
    ip_350_374: 'IP 350–374 (Kurang)',
    ip_under_350: 'IP < 350 (Evaluasi)',
  };

  const activeChips = [
    fBulan && { label: `Bulan: ${filterOptions.bulan.find((b) => b[0] === fBulan)?.[1] || fBulan}`, clear: () => setFBulan('') },
    fTs && { label: `TS: ${fTs}`, clear: () => setFTs('') },
    fPh && { label: `PH: ${fPh}`, clear: () => setFPh('') },
    fDoc && { label: `DOC: ${fDoc}`, clear: () => setFDoc('') },
    fPakan && { label: `Pakan: ${fPakan}`, clear: () => setFPakan('') },
    fStatus && { label: `Status: ${fStatus}`, clear: () => setFStatus('') },
    fIpRank && { label: ipRankLabels[fIpRank] || `Rank IP: ${fIpRank}`, clear: () => setFIpRank('') },
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>;

  if (loading && !data) {
    return <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }
  if (!data) return null;

  const metricLabel = { ip: 'Est IP', fcr: 'FCR', bw: 'BW (Kg)', dh: 'DH (%)' }[metric];
  const metricDec = metric === 'ip' ? 0 : metric === 'fcr' || metric === 'bw' ? 2 : 1;
  const maxChartVal = Math.max(1, ...chartSeries.map((c) => c.val));
  const minChartVal = chartSeries.length ? Math.min(...chartSeries.map((c) => c.val)) : 0;

  const donutSegs = [
    { key: 'ip_400', label: 'IP ≥ 400', desc: 'Istimewa', count: stats.grades.ip_400, color: '#059669' },
    { key: 'ip_375_399', label: '375–399', desc: 'Baik', count: stats.grades.ip_375_399, color: '#2563eb' },
    { key: 'ip_350_374', label: '350–374', desc: 'Kurang', count: stats.grades.ip_350_374, color: '#f59e0b' },
    { key: 'ip_under_350', label: 'IP < 350', desc: 'Evaluasi', count: stats.grades.ip_under_350, color: '#ef4444' },
  ];
  const donutRadius = 38;
  const donutCircum = 2 * Math.PI * donutRadius;
  let donutOffset = 0;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari flok, TS, DOC, pakan, status..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showFilters || activeChips.length > 0
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter {activeChips.length > 0 ? `(${activeChips.length})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setShowAnalytics((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                showAnalytics
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Analitik
            </button>

            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Tabel
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Kartu
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4 lg:grid-cols-7">
            <select value={fBulan} onChange={(e) => setFBulan(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua Bulan</option>
              {filterOptions.bulan.map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
            <select value={fTs} onChange={(e) => setFTs(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua TS</option>
              {filterOptions.ts.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select value={fPh} onChange={(e) => setFPh(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua PH</option>
              {filterOptions.ph.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select value={fDoc} onChange={(e) => setFDoc(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua DOC</option>
              {filterOptions.doc.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select value={fPakan} onChange={(e) => setFPakan(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua Pakan</option>
              {filterOptions.pakan.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua Status</option>
              {filterOptions.status.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select value={fIpRank} onChange={(e) => setFIpRank(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
              <option value="">Semua IP</option>
              <option value="ip_400">IP ≥ 400 (Istimewa)</option>
              <option value="ip_375_399">IP 375–399 (Baik)</option>
              <option value="under_375">IP &lt; 375 (Perhatian)</option>
              <option value="ip_350_374">IP 350–374 (Kurang)</option>
              <option value="ip_under_350">IP &lt; 350 (Evaluasi)</option>
            </select>
          </div>
        )}

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setFBulan('');
                setFTs('');
                setFPh('');
                setFDoc('');
                setFPakan('');
                setFStatus('');
                setFIpRank('');
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Reset semua
            </button>
          </div>
        )}
      </div>

      {/* Analytics Panel */}
      {showAnalytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Rata-rata Est IP</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                {fmtId(stats.avgIp, 0)}
              </div>
              <button
                type="button"
                onClick={() => toggleIpGradeFilter('under_375')}
                className={`mt-1 text-left text-xs font-semibold transition hover:underline tabular-nums ${
                  fIpRank === 'under_375' ? 'text-rose-800 underline' : 'text-rose-600'
                }`}
              >
                {stats.under375} flok di bawah IP 375 →
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Rata-rata FCR · BW</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                {fmtId(stats.avgFcr, 2)}{' '}
                <span className="text-base font-semibold text-slate-400">· {fmtId(stats.avgBw, 2)} kg</span>
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">DH rata-rata {fmtId(stats.avgDh, 1)}%</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Flok Terfilter</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                {fmtId(stats.count)}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Populasi {fmtId(stats.popSum)} ekor
              </div>
            </div>
            {/* Interactive IP Grade Donut */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs font-medium text-slate-500 mb-2">Distribusi Grade IP (Klik Filter)</div>
              <div className="flex items-center gap-3">
                <svg width="86" height="86" viewBox="0 0 96 96" className="shrink-0 -rotate-90">
                  <circle cx="48" cy="48" r={donutRadius} fill="transparent" stroke="#f1f5f9" strokeWidth="12" />
                  {donutSegs.map((seg) => {
                    if (seg.count <= 0 || stats.gradeTotal <= 0) return null;
                    const pct = seg.count / stats.gradeTotal;
                    const dash = pct * donutCircum;
                    const curOffset = donutOffset;
                    donutOffset += dash;
                    const isAct = fIpRank === seg.key;
                    return (
                      <circle
                        key={seg.key}
                        cx="48"
                        cy="48"
                        r={donutRadius}
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth={isAct ? 15 : 12}
                        strokeDasharray={`${dash.toFixed(2)} ${donutCircum.toFixed(2)}`}
                        strokeDashoffset={(-curOffset).toFixed(2)}
                        onMouseEnter={() =>
                          setDonutHover({ label: seg.label, count: seg.count, pct: Math.round(pct * 100) })
                        }
                        onMouseLeave={() => setDonutHover(null)}
                        onClick={() => toggleIpGradeFilter(seg.key)}
                        className="cursor-pointer transition-all hover:opacity-85"
                      />
                    );
                  })}
                  <g className="rotate-90 origin-center">
                    <text x="48" y="46" textAnchor="middle" className="fill-slate-900 font-display text-[13px] font-extrabold">
                      {donutHover ? donutHover.count : stats.count}
                    </text>
                    <text x="48" y="59" textAnchor="middle" className="fill-slate-500 text-[8px] font-semibold">
                      {donutHover ? `${donutHover.pct}%` : 'FLOK'}
                    </text>
                  </g>
                </svg>
                <div className="flex-1 space-y-1">
                  {donutSegs.map((seg) => {
                    const isAct = fIpRank === seg.key;
                    const pct = stats.gradeTotal ? Math.round((seg.count / stats.gradeTotal) * 100) : 0;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onClick={() => toggleIpGradeFilter(seg.key)}
                        className={`flex w-full items-center justify-between rounded px-1.5 py-0.5 text-[11px] transition ${
                          isAct ? 'bg-blue-50 font-bold text-blue-800 ring-1 ring-blue-400' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: seg.color }} />
                          {seg.label}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {seg.count} ({pct}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Main Flok Chart */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Grafik {metricLabel} per Flok (Top {chartSeries.length})
                  </h3>
                  <p className="text-xs text-slate-500">Klik batang atau titik untuk membuka detail flok</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    {(['ip', 'fcr', 'bw', 'dh'] as MetricKey[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMetric(m)}
                        className={`rounded-md px-2 py-1 font-semibold uppercase ${
                          metric === m ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setChartType('bar')}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        chartType === 'bar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartType('line')}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        chartType === 'line' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {chartSeries.length === 0 ? (
                <div className="flex h-48 items-center justify-center text-xs text-slate-400">
                  Tidak ada data numerik untuk metrik ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${Math.max(540, chartSeries.length * 42)} 210`}
                    className="h-52 w-full min-w-[520px]"
                  >
                    {chartType === 'bar' ? (
                      chartSeries.map((pt, idx) => {
                        const x = 16 + idx * 42;
                        const h = Math.max(8, Math.round((pt.val / maxChartVal) * 140));
                        const y = 162 - h;
                        const fill =
                          metric === 'ip'
                            ? getIpTier(pt.val).accentHex
                            : '#2563eb';
                        return (
                          <g
                            key={`${pt.label}-${idx}`}
                            onClick={() => setSelectedRow(pt.row)}
                            className="cursor-pointer"
                          >
                            <rect x={x} y={y} width={26} height={h} rx={4} fill={fill} opacity={0.9} />
                            <text x={x + 13} y={y - 5} textAnchor="middle" className="fill-slate-600 text-[9px] font-mono">
                              {fmtId(pt.val, metricDec)}
                            </text>
                            <text x={x + 13} y={180} textAnchor="middle" className="fill-slate-500 text-[9px]">
                              {pt.label.slice(0, 6)}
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
                          points={chartSeries
                            .map((pt, idx) => {
                              const x = 28 + idx * 42;
                              const range = Math.max(0.01, maxChartVal - minChartVal * 0.9);
                              const y = 158 - ((pt.val - minChartVal * 0.9) / range) * 130;
                              return `${x},${y}`;
                            })
                            .join(' ')}
                        />
                        {chartSeries.map((pt, idx) => {
                          const x = 28 + idx * 42;
                          const range = Math.max(0.01, maxChartVal - minChartVal * 0.9);
                          const y = 158 - ((pt.val - minChartVal * 0.9) / range) * 130;
                          return (
                            <g key={`${pt.label}-${idx}`} onClick={() => setSelectedRow(pt.row)} className="cursor-pointer">
                              <circle cx={x} cy={y} r={4.5} fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
                              <text x={x} y={y - 9} textAnchor="middle" className="fill-slate-600 text-[9px] font-mono">
                                {fmtId(pt.val, metricDec)}
                              </text>
                              <text x={x} y={182} textAnchor="middle" className="fill-slate-500 text-[9px]">
                                {pt.label.slice(0, 6)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    )}
                  </svg>
                </div>
              )}
            </div>

            {/* Interactive Category Comparison */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">Komparasi {metricLabel}</h3>
                  <p className="text-[11px] text-slate-500">Klik item untuk memfilter tabel & grafik</p>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                  {(['ts', 'doc', 'pakan', 'status'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCatBy(c)}
                      className={`rounded-md px-2 py-0.5 font-semibold uppercase ${
                        catBy === c ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {categoryBars.map((item) => {
                  const maxCat = Math.max(metric === 'ip' ? 420 : 1, ...categoryBars.map((c) => c.avg));
                  const pct = Math.min(100, Math.round((item.avg / maxCat) * 100));
                  const isAct = activeCategoryValue === item.name;
                  const barColor = metric === 'ip' ? getIpTier(item.avg).accentHex : '#2563eb';
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => toggleCategoryFilter(item.name)}
                      title={isAct ? 'Klik untuk hapus filter' : `Klik untuk filter ${catBy.toUpperCase()}: ${item.name}`}
                      className={`block w-full rounded-lg px-2.5 py-2 text-left transition ${
                        isAct
                          ? 'bg-blue-50 ring-1 ring-blue-500'
                          : 'hover:bg-slate-50 border border-transparent hover:border-slate-200'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className={`truncate font-semibold ${isAct ? 'text-blue-800' : 'text-slate-800'}`}>
                          {item.name} <span className="font-normal text-slate-400">({item.count} flok)</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-600 tabular-nums">
                          <strong style={{ color: barColor }}>{fmtId(item.avg, metricDec)}</strong>
                          {metric === 'ip' && item.avgFcr > 0 && (
                            <span className="text-slate-400"> · FCR {fmtId(item.avgFcr, 2)}</span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.max(5, pct)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Data Table / Cards */}
      {viewMode === 'table' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {headers.map((h, idx) => (
                    <th key={idx} className="whitespace-nowrap px-3 py-2.5">
                      {h || `Col ${idx + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const isLowIp = row.ipNum > 0 && row.ipNum < 375;
                  return (
                    <tr
                      key={row.rowNumber}
                      onClick={() => setSelectedRow(row)}
                      className={`cursor-pointer transition ${
                        isLowIp ? 'bg-rose-50/75 hover:bg-rose-100/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      {row.cells.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`whitespace-nowrap px-3 py-2 tabular-nums ${
                            cIdx === 1
                              ? 'font-semibold text-slate-900'
                              : cIdx === colIdx.ip && isLowIp
                                ? 'font-bold text-rose-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {val || '-'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 border-t border-slate-200 bg-slate-100 font-semibold text-slate-900 text-xs">
                <tr>
                  <td colSpan={headers.length} className="px-4 py-2.5 tabular-nums">
                    Total {fmtId(stats.count)} flok · Populasi {fmtId(stats.popSum)} · Rata-rata IP{' '}
                    {fmtId(stats.avgIp, 0)} · FCR {fmtId(stats.avgFcr, 2)} · BW {fmtId(stats.avgBw, 2)} kg · DH{' '}
                    {fmtId(stats.avgDh, 1)}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((row) => {
            const isLowIp = row.ipNum > 0 && row.ipNum < 375;
            const tier = getIpTier(row.ipNum);
            return (
              <button
                key={row.rowNumber}
                type="button"
                onClick={() => setSelectedRow(row)}
                className={`rounded-xl border p-4 text-left transition ${
                  isLowIp
                    ? 'border-rose-200 bg-rose-50/60 hover:border-rose-300'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-slate-900">{row.cells[1]}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {[row.ts, row.doc, row.pakan].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <div className={`font-mono text-sm font-bold tabular-nums ${tier.textClass}`}>
                    IP {row.ipNum > 0 ? fmtId(row.ipNum, 0) : '-'}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">FCR</div>
                    <div className="font-mono font-semibold text-slate-800">{row.cells[colIdx.fcr] || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">BW</div>
                    <div className="font-mono font-semibold text-slate-800">{row.cells[colIdx.bw] || '-'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">DH</div>
                    <div className="font-mono font-semibold text-slate-800">{row.cells[colIdx.dh] || '-'}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Slide-over Detail Flok Drawer */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">{selectedRow.cells[1]}</h3>
                <p className="text-xs text-slate-500">
                  TS {selectedRow.ts || '-'} · Baris Sheet #{selectedRow.rowNumber} · {selectedRow.bulanLabel || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <dl className="divide-y divide-slate-100">
                {headers.map((h, idx) => (
                  <div key={idx} className="flex items-baseline justify-between gap-4 py-2 text-xs">
                    <dt className="font-medium text-slate-500">{h || `Kolom ${idx + 1}`}</dt>
                    <dd className="text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {selectedRow.cells[idx] || '-'}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <a
                href={buildWaUrl(
                  '',
                  `*PERFORMA FLOK: ${selectedRow.cells[1]}*\nTS: ${selectedRow.ts || '-'}\nIP: ${
                    selectedRow.cells[colIdx.ip] || '-'
                  }\nFCR: ${selectedRow.cells[colIdx.fcr] || '-'}\nBW: ${
                    selectedRow.cells[colIdx.bw] || '-'
                  }\nDH: ${selectedRow.cells[colIdx.dh] || '-'}\nStatus: ${selectedRow.status || '-'}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Bagikan Ringkasan via WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
