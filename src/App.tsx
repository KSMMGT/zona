import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Calculator,
  Calendar,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardEdit,
  Database,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  RefreshCw,
  Scale,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import {
  AuthExpiredError,
  autoDiscoverMgtSpreadsheet,
  fetchSpreadsheetMeta,
  listDriveSpreadsheets,
  type DriveSpreadsheetFile,
} from './services/sheetsApi';
import {
  appendPoacToSheet,
  loadAmpuanData,
  loadDashboardData,
  loadEstPerformData,
  loadMappingData,
  loadPanenConfig,
  loadPerfData,
  loadPlanCiData,
  loadPoacData,
  loadResumeProspekData,
  loadTsProfileBundle,
  loadWeeklyPlanConfig,
  loadWeeklyPlanData,
  savePanenToSheet,
  saveProspekToSheet,
  saveWeeklyPlanToSheet,
  updateAmpuanRowInSheet,
  updateDashboardFilterInSheet,
  updateEstPerformNoteInSheet,
  updateEstPerformRowInSheet,
  updateMappingRowInSheet,
  updatePlanCiRowInSheet,
  updatePoacRowInSheet,
} from './services/mgtSheetsService';
import type {
  AmpuanData,
  ConfirmActionRequest,
  DashboardData,
  EstPerformData,
  MappingData,
  NavModuleId,
  PanenConfigData,
  PerfData,
  PlanCiData,
  PoacData,
  ResumeProspekData,
  SpreadsheetMeta,
  TsProfileBundle,
  WeeklyPlanBlock,
  WeeklyPlanConfig,
  WeeklyPlanMap,
} from './types/mgt';
import { fmtId, getMondayOfWeekIso } from './utils/formatters';
import { ConfirmModal } from './components/ConfirmModal';
import { AuthConnectView } from './components/AuthConnectView';
import { AiAnalyzeModal } from './components/AiAnalyzeModal';
import { DashboardMappingView } from './components/DashboardMappingView';
import { Perf26View } from './components/Perf26View';
import { EstPerformView } from './components/EstPerformView';
import { PlanCiView } from './components/PlanCiView';
import { AmpuanView } from './components/AmpuanView';
import { MappingView, PoacView } from './components/MappingPoacViews';
import { ResumeProspekView } from './components/ResumeProspekView';
import { TsProfileView } from './components/TsProfileView';
import { WeeklyPlanView } from './components/WeeklyPlanView';
import { InputPanenView, InputPoacView, InputProspekView } from './components/InputFormsViews';

const LS_SHEET_ID = 'integrasi_mgt_spreadsheet_id';
const LS_SYNC_INTERVAL = 'integrasi_mgt_sync_sec';

interface NavItem {
  id: NavModuleId;
  label: string;
  group: 'Monitoring' | 'Perencanaan & Tim' | 'Input Operasional';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'DASHBOARD MAPPING PER KECAMATAN', label: 'Dashboard Mapping', group: 'Monitoring', icon: LayoutDashboard },
  { id: 'TS_PROFILE', label: 'Profiling TS 360°', group: 'Monitoring', icon: UserCheck },
  { id: 'PERF 26', label: 'Performa 26', group: 'Monitoring', icon: BarChart3 },
  { id: 'HITUNG EST PERFORM', label: 'Hitung Est Perform', group: 'Monitoring', icon: Calculator },
  { id: 'PLAN CI DES 26', label: 'Plan CI Des 26', group: 'Perencanaan & Tim', icon: CalendarClock },
  { id: 'AMPUAN', label: 'Ampuan TS', group: 'Perencanaan & Tim', icon: Users },
  { id: 'MAPPING', label: 'Database Mapping', group: 'Perencanaan & Tim', icon: Map },
  { id: 'POAC', label: 'Tracking POAC', group: 'Perencanaan & Tim', icon: CheckSquare },
  { id: 'RESUME PROSPEK PER TS', label: 'Resume Prospek TS', group: 'Perencanaan & Tim', icon: Database },
  { id: 'WEEKLY_PLAN', label: 'Plan Kerja Mingguan', group: 'Perencanaan & Tim', icon: Calendar },
  { id: 'INPUT_PROSPEK', label: 'Input Prospek KSM', group: 'Input Operasional', icon: FilePlus2 },
  { id: 'INPUT_POAC', label: 'Input POAC Baru', group: 'Input Operasional', icon: ClipboardEdit },
  { id: 'INPUT_PANEN', label: 'Input Panen & RHPP', group: 'Input Operasional', icon: Scale },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getAccessToken()));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [savedSheetId, setSavedSheetId] = useState<string>(() => localStorage.getItem(LS_SHEET_ID) || '');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMeta | null>(null);
  const [switchingSheet, setSwitchingSheet] = useState(false);
  const [discoveringSheet, setDiscoveringSheet] = useState(false);
  const [discoveredFiles, setDiscoveredFiles] = useState<DriveSpreadsheetFile[]>([]);
  const autoDiscoverAttemptedRef = useRef(false);

  const [activeNav, setActiveNav] = useState<NavModuleId>('DASHBOARD MAPPING PER KECAMATAN');
  const [tsJumpKey, setTsJumpKey] = useState<string | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [syncIntervalSec, setSyncIntervalSec] = useState<number>(() => {
    const v = Number(localStorage.getItem(LS_SYNC_INTERVAL));
    return [0, 15, 30, 60].includes(v) ? v : 30;
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Module Data Cache
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [perfData, setPerfData] = useState<PerfData | null>(null);
  const [estPerformData, setEstPerformData] = useState<EstPerformData | null>(null);
  const [planCiData, setPlanCiData] = useState<PlanCiData | null>(null);
  const [ampuanData, setAmpuanData] = useState<AmpuanData | null>(null);
  const [mappingData, setMappingData] = useState<MappingData | null>(null);
  const [poacData, setPoacData] = useState<PoacData | null>(null);
  const [resumeProspekData, setResumeProspekData] = useState<ResumeProspekData | null>(null);
  const [tsBundle, setTsBundle] = useState<TsProfileBundle | null>(null);
  const [panenConfig, setPanenConfig] = useState<PanenConfigData | null>(null);
  const [weeklyConfig, setWeeklyConfig] = useState<WeeklyPlanConfig | null>(null);
  const [weeklyWeekStart, setWeeklyWeekStart] = useState<string>(() => getMondayOfWeekIso());
  const [weeklyPlanMap, setWeeklyPlanMap] = useState<WeeklyPlanMap>({});

  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 3600);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = initAuth(
      (u) => {
        setUser(u);
        setHasToken(true);
      },
      (u) => {
        setUser(u);
        setHasToken(false);
      }
    );
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { user: signedUser } = await googleSignIn();
      autoDiscoverAttemptedRef.current = false;
      setUser(signedUser);
      setHasToken(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logoutGoogle();
    setUser(null);
    setHasToken(false);
    setSheetMeta(null);
    setDiscoveredFiles([]);
    autoDiscoverAttemptedRef.current = false;
  };

  const applyConnectedMeta = useCallback((meta: SpreadsheetMeta) => {
    setSheetMeta(meta);
    setSavedSheetId(meta.spreadsheetId);
    localStorage.setItem(LS_SHEET_ID, meta.spreadsheetId);
    setSwitchingSheet(false);
    setLoadError(null);
    setDashboardData(null);
    setPerfData(null);
    setEstPerformData(null);
    setPlanCiData(null);
    setAmpuanData(null);
    setMappingData(null);
    setPoacData(null);
    setResumeProspekData(null);
    setTsBundle(null);
    setPanenConfig(null);
    setWeeklyConfig(null);
    setWeeklyPlanMap({});
  }, []);

  const handleConnectSpreadsheet = useCallback(
    async (spreadsheetId: string) => {
      const meta = await fetchSpreadsheetMeta(spreadsheetId);
      applyConnectedMeta(meta);
    },
    [applyConnectedMeta]
  );

  const handleRefreshDriveFiles = useCallback(async () => {
    setDiscoveringSheet(true);
    try {
      const files = await listDriveSpreadsheets();
      setDiscoveredFiles(files);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setHasToken(false);
      }
    } finally {
      setDiscoveringSheet(false);
    }
  }, []);

  // Automatically connect saved spreadsheet or auto-discover INTEGRASI MGT from Google Drive right after Sign-In
  useEffect(() => {
    if (!hasToken || sheetMeta || switchingSheet || autoDiscoverAttemptedRef.current) return;
    autoDiscoverAttemptedRef.current = true;

    let cancelled = false;
    const runAutoConnect = async () => {
      setDiscoveringSheet(true);
      try {
        if (savedSheetId) {
          try {
            const meta = await fetchSpreadsheetMeta(savedSheetId);
            if (!cancelled) {
              applyConnectedMeta(meta);
              listDriveSpreadsheets()
                .then((files) => !cancelled && setDiscoveredFiles(files))
                .catch(() => {});
              return;
            }
          } catch {
            // saved sheet not accessible anymore, fall through to Drive auto-discovery
          }
        }

        const { matchedMeta, files } = await autoDiscoverMgtSpreadsheet();
        if (cancelled) return;
        setDiscoveredFiles(files);
        if (matchedMeta) {
          applyConnectedMeta(matchedMeta);
          showToast(`Terhubung otomatis ke "${matchedMeta.title}"`);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof AuthExpiredError) {
          clearAccessToken();
          setHasToken(false);
        }
      } finally {
        if (!cancelled) setDiscoveringSheet(false);
      }
    };

    runAutoConnect();
    return () => {
      cancelled = true;
    };
  }, [hasToken, sheetMeta, savedSheetId, switchingSheet, applyConnectedMeta, showToast]);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setHasToken(false);
        setAuthError('Sesi Google Sheets berakhir. Silakan masuk kembali untuk melanjutkan sinkronisasi.');
        return;
      }
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyinkronkan Google Sheets.';
      setLoadError(msg);
      showToast(msg);
    },
    [showToast]
  );

  const loadActiveModule = useCallback(
    async (mod: NavModuleId, silent = false) => {
      if (!sheetMeta || !hasToken) return;
      if (!silent) setLoadError(null);
      setIsSyncing(true);
      try {
        const spId = sheetMeta.spreadsheetId;
        switch (mod) {
          case 'DASHBOARD MAPPING PER KECAMATAN':
            setDashboardData(await loadDashboardData(spId));
            break;
          case 'PERF 26':
            setPerfData(await loadPerfData(spId));
            break;
          case 'HITUNG EST PERFORM':
            setEstPerformData(await loadEstPerformData(spId));
            break;
          case 'PLAN CI DES 26':
            setPlanCiData(await loadPlanCiData(spId));
            break;
          case 'AMPUAN':
            setAmpuanData(await loadAmpuanData(spId));
            break;
          case 'MAPPING':
            setMappingData(await loadMappingData(spId));
            break;
          case 'POAC':
            setPoacData(await loadPoacData(spId));
            break;
          case 'RESUME PROSPEK PER TS':
            setResumeProspekData(await loadResumeProspekData(spId, sheetMeta));
            break;
          case 'TS_PROFILE':
            setTsBundle(await loadTsProfileBundle(spId, sheetMeta));
            break;
          case 'INPUT_PANEN':
            setPanenConfig(await loadPanenConfig(spId, sheetMeta));
            break;
          case 'WEEKLY_PLAN': {
            const [cfg, map] = await Promise.all([
              loadWeeklyPlanConfig(spId, sheetMeta),
              loadWeeklyPlanData(spId, weeklyWeekStart, sheetMeta),
            ]);
            setWeeklyConfig(cfg);
            setWeeklyPlanMap(map);
            break;
          }
          case 'INPUT_PROSPEK':
          case 'INPUT_POAC':
            break;
        }
        setLastSyncAt(
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch (err) {
        handleApiError(err);
      } finally {
        setIsSyncing(false);
      }
    },
    [sheetMeta, hasToken, weeklyWeekStart, handleApiError]
  );

  // Load whenever module, spreadsheet, or selected week changes
  useEffect(() => {
    if (!sheetMeta || !hasToken || switchingSheet) return;
    loadActiveModule(activeNav, false);
  }, [activeNav, sheetMeta, hasToken, switchingSheet, weeklyWeekStart, loadActiveModule]);

  // Real-time auto-polling timer (pauses when tab hidden or modal open or on manual forms)
  useEffect(() => {
    if (!sheetMeta || !hasToken || switchingSheet || syncIntervalSec <= 0) return;
    if (['INPUT_PROSPEK', 'INPUT_POAC', 'INPUT_PANEN', 'WEEKLY_PLAN'].includes(activeNav)) return;

    const timer = window.setInterval(() => {
      if (document.hidden || confirmRequest || aiModalOpen) return;
      loadActiveModule(activeNav, true);
    }, syncIntervalSec * 1000);

    return () => window.clearInterval(timer);
  }, [sheetMeta, hasToken, switchingSheet, syncIntervalSec, activeNav, confirmRequest, aiModalOpen, loadActiveModule]);

  const activeNavMeta = useMemo(() => NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0], [activeNav]);

  // Build concise live data context for AI Deep Analysis
  const aiContextSummary = useMemo(() => {
    const lines: string[] = [`Spreadsheet: ${sheetMeta?.title || '-'}`, `Modul: ${activeNavMeta.label}`];
    if (activeNav === 'DASHBOARD MAPPING PER KECAMATAN' && dashboardData) {
      lines.push(`Total Populasi: ${dashboardData.kpis.totalPopulasi}, Total Plasma: ${dashboardData.kpis.totalPlasma}, Kecamatan Aktif: ${dashboardData.kpis.kecamatanAktif}`);
      lines.push(`Top Wilayah: ${dashboardData.topWilayah.map((w) => `${w.nama} (${w.populasi})`).join(', ')}`);
      lines.push(`Top Kemitraan: ${dashboardData.topKemitraan.map((m) => `${m.nama} (${m.populasi})`).join(', ')}`);
    } else if (activeNav === 'PERF 26' && perfData) {
      const ips = perfData.rows.map((r) => r.ipNum).filter((n) => n > 0);
      const avgIp = ips.length ? ips.reduce((a, b) => a + b, 0) / ips.length : 0;
      const low = perfData.rows.filter((r) => r.ipNum > 0 && r.ipNum < 375);
      lines.push(`Jumlah Flok: ${perfData.rows.length}, Rata-rata Est IP: ${fmtId(avgIp, 1)}, Flok IP < 375: ${low.length}`);
      lines.push(
        `Sample Flok IP < 375: ${low
          .slice(0, 12)
          .map((r) => `${r.cells[1]} (TS ${r.ts}, IP ${fmtId(r.ipNum, 0)})`)
          .join('; ')}`
      );
    } else if (activeNav === 'TS_PROFILE' && tsBundle) {
      lines.push(`Daftar TS: ${tsBundle.tsList.join(', ')}`);
      lines.push(`Total Flok PERF 26: ${tsBundle.perf.rows.length}, Ampuan: ${tsBundle.ampuan.summary.totalPopulasi} ekor, POAC: ${tsBundle.poac.rows.length} item`);
    } else if (activeNav === 'AMPUAN' && ampuanData) {
      lines.push(`Total Populasi Ampuan: ${fmtId(ampuanData.summary.totalPopulasi)} (${ampuanData.summary.totalData} flok)`);
      lines.push(`Per TS: ${ampuanData.tsSections.map((s) => `${s.ts}: ${fmtId(s.calcTotalPop)}`).join(', ')}`);
    } else if (activeNav === 'PLAN CI DES 26' && planCiData) {
      lines.push(`Blok Minggu: ${planCiData.weeks.map((w) => `${w.title} (${w.totalBox} box)`).join(', ')}`);
    } else if (activeNav === 'POAC' && poacData) {
      const done = poacData.rows.filter((r) => r.checked).length;
      lines.push(`Total POAC: ${poacData.rows.length}, Selesai: ${done}`);
    } else if (activeNav === 'RESUME PROSPEK PER TS' && resumeProspekData) {
      lines.push(`Ringkasan TS: ${resumeProspekData.tsRows.map((r) => `${r.tsRaw}: ${r.totalProspek} prospek (minat ${r.rataMinatDisp})`).join(', ')}`);
    } else {
      lines.push('Konteks operasional aktif tersinkronisasi dari Google Sheets.');
    }
    return lines.join('\n');
  }, [activeNav, activeNavMeta, sheetMeta, dashboardData, perfData, tsBundle, ampuanData, planCiData, poacData, resumeProspekData]);

  // Show Sign-In or Spreadsheet Connect screen when needed
  if (!hasToken || !sheetMeta || switchingSheet) {
    return (
      <AuthConnectView
        user={user}
        hasToken={hasToken}
        authLoading={authLoading}
        authError={authError}
        discovering={discoveringSheet}
        discoveredFiles={discoveredFiles}
        onRefreshDriveFiles={handleRefreshDriveFiles}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        connectedMeta={sheetMeta}
        savedUrlOrId={savedSheetId}
        onConnectSpreadsheet={handleConnectSpreadsheet}
        onCancelSwitch={sheetMeta ? () => setSwitchingSheet(false) : undefined}
      />
    );
  }

  const navGroups: Array<NavItem['group']> = ['Monitoring', 'Perencanaan & Tim', 'Input Operasional'];

  const renderSidebarLinks = (isMobile = false) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {navGroups.map((group) => (
        <div key={group} className="space-y-1">
          {(!sidebarCollapsed || isMobile) && (
            <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group}
            </div>
          )}
          {NAV_ITEMS.filter((n) => n.group === group).map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  setActiveNav(item.id);
                  if (isMobile) setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-slate-200 bg-white transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 font-display text-xs font-extrabold text-white">
                IM
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-extrabold tracking-tight text-slate-900">
                  INTEGRASI MGT
                </div>
                <div className="truncate text-[10px] font-medium text-slate-500">Live Google Sheets</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {renderSidebarLinks(false)}

        <div className="border-t border-slate-200 p-3 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setSwitchingSheet(true);
              if (!discoveredFiles.length) handleRefreshDriveFiles();
            }}
            title="Ganti Spreadsheet"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
            {!sidebarCollapsed && <span className="truncate">{sheetMeta.title}</span>}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            title="Keluar Akun"
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-slate-900/45 backdrop-blur-[2px]">
          <div className="flex h-full w-72 flex-col bg-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="font-display text-sm font-extrabold text-slate-900">INTEGRASI MGT</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-1.5 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarLinks(true)}
            <div className="border-t border-slate-200 p-3 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSwitchingSheet(true);
                  if (!discoveredFiles.length) handleRefreshDriveFiles();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Ganti Spreadsheet
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                {activeNavMeta.label}
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <a
                  href={sheetMeta.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 truncate hover:text-blue-600"
                >
                  <span className="truncate max-w-[160px] sm:max-w-[260px]">{sheetMeta.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                {lastSyncAt && <span className="hidden sm:inline font-mono">· Sinkron {lastSyncAt}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={syncIntervalSec}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSyncIntervalSec(v);
                localStorage.setItem(LS_SYNC_INTERVAL, String(v));
              }}
              aria-label="Interval auto-sinkronisasi"
              className="hidden sm:block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value={15}>Auto 15d</option>
              <option value={30}>Auto 30d</option>
              <option value={60}>Auto 60d</option>
              <option value={0}>Manual</option>
            </select>

            <button
              type="button"
              onClick={() => loadActiveModule(activeNav, false)}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-blue-600' : ''}`} />
              <span className="hidden sm:inline">Sinkronkan</span>
            </button>

            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Analisis</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {loadError && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => loadActiveModule(activeNav, false)}
                className="rounded-md border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {activeNav === 'DASHBOARD MAPPING PER KECAMATAN' && (
            <DashboardMappingView
              data={dashboardData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onUpdateFilter={async (kec, mitra) => {
                const updated = await updateDashboardFilterInSheet(sheetMeta.spreadsheetId, kec, mitra);
                setDashboardData(updated);
                showToast('Filter dashboard berhasil disinkronkan.');
              }}
            />
          )}

          {activeNav === 'PERF 26' && <Perf26View data={perfData} loading={isSyncing} />}

          {activeNav === 'HITUNG EST PERFORM' && (
            <EstPerformView
              data={estPerformData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onSaveRow={async (rowNumber, vals) => {
                const updated = await updateEstPerformRowInSheet(sheetMeta.spreadsheetId, rowNumber, vals);
                setEstPerformData(updated);
                showToast(`Estimasi baris #${rowNumber} tersimpan & rumus dihitung ulang.`);
              }}
              onSaveNote={async (note) => {
                const updated = await updateEstPerformNoteInSheet(sheetMeta.spreadsheetId, note);
                setEstPerformData(updated);
                showToast('Parameter & komposisi pakan berhasil diperbarui.');
              }}
            />
          )}

          {activeNav === 'PLAN CI DES 26' && (
            <PlanCiView
              data={planCiData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onUpdateRow={async (rowNumber, ipCol, changes) => {
                const updated = await updatePlanCiRowInSheet(sheetMeta.spreadsheetId, rowNumber, ipCol, changes);
                setPlanCiData(updated);
                showToast(`Plan CI baris #${rowNumber} diperbarui.`);
              }}
            />
          )}

          {activeNav === 'AMPUAN' && (
            <AmpuanView
              data={ampuanData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onUpdateRow={async (rowNumber, blockIndex, changes) => {
                const updated = await updateAmpuanRowInSheet(sheetMeta.spreadsheetId, rowNumber, blockIndex, changes);
                setAmpuanData(updated);
                showToast('Data Ampuan berhasil diperbarui.');
              }}
            />
          )}

          {activeNav === 'MAPPING' && (
            <MappingView
              data={mappingData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onUpdateRow={async (headers, rowNumber, tgl, umur) => {
                await updateMappingRowInSheet(sheetMeta.spreadsheetId, headers, rowNumber, tgl, umur);
                setMappingData(await loadMappingData(sheetMeta.spreadsheetId));
                showToast(`Baris Mapping #${rowNumber} berhasil diperbarui.`);
              }}
            />
          )}

          {activeNav === 'POAC' && (
            <PoacView
              data={poacData}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onUpdateRow={async (rowNumber, isChecked, prog) => {
                const updated = await updatePoacRowInSheet(sheetMeta.spreadsheetId, rowNumber, isChecked, prog);
                setPoacData(updated);
                showToast(`POAC baris #${rowNumber} disinkronkan.`);
              }}
            />
          )}

          {activeNav === 'RESUME PROSPEK PER TS' && (
            <ResumeProspekView
              data={resumeProspekData}
              loading={isSyncing}
              onJumpToTsProfile={(tsKey) => {
                setTsJumpKey(tsKey);
                setActiveNav('TS_PROFILE');
              }}
            />
          )}

          {activeNav === 'TS_PROFILE' && (
            <TsProfileView
              bundle={tsBundle}
              loading={isSyncing}
              initialTs={tsJumpKey}
              onRequestConfirm={setConfirmRequest}
              onUpdatePoac={async (rowNumber, isChecked, prog) => {
                await updatePoacRowInSheet(sheetMeta.spreadsheetId, rowNumber, isChecked, prog);
                setTsBundle(await loadTsProfileBundle(sheetMeta.spreadsheetId, sheetMeta));
                showToast('POAC berhasil disinkronkan.');
              }}
            />
          )}

          {activeNav === 'WEEKLY_PLAN' && (
            <WeeklyPlanView
              config={weeklyConfig}
              planMap={weeklyPlanMap}
              weekStart={weeklyWeekStart}
              loading={isSyncing}
              onChangeWeek={setWeeklyWeekStart}
              onRequestConfirm={setConfirmRequest}
              onToast={showToast}
              onSaveWeek={async (weekIso, entries: Array<{ hari: string; tanggal: string; role: string; nama: string; ringkasan: string; items: WeeklyPlanBlock[] }>) => {
                const savedWeeks = await saveWeeklyPlanToSheet(sheetMeta.spreadsheetId, weekIso, entries);
                setWeeklyConfig((prev) => ({
                  flokSuggestions: prev?.flokSuggestions || [],
                  savedWeeks,
                }));
                setWeeklyPlanMap(await loadWeeklyPlanData(sheetMeta.spreadsheetId, weekIso, sheetMeta));
                showToast('Plan kerja mingguan tersimpan ke PLAN_HARIAN_MINGGUAN.');
              }}
            />
          )}

          {activeNav === 'INPUT_PROSPEK' && (
            <InputProspekView
              onRequestConfirm={setConfirmRequest}
              onToast={showToast}
              onSave={async (formData) => {
                await saveProspekToSheet(sheetMeta.spreadsheetId, formData);
                showToast('Laporan prospek berhasil disimpan ke LAPORAN_PROSPEK.');
              }}
            />
          )}

          {activeNav === 'INPUT_POAC' && (
            <InputPoacView
              onRequestConfirm={setConfirmRequest}
              onSave={async (formData) => {
                await appendPoacToSheet(sheetMeta.spreadsheetId, formData);
                showToast('Item POAC baru berhasil disimpan.');
              }}
            />
          )}

          {activeNav === 'INPUT_PANEN' && (
            <InputPanenView
              config={panenConfig}
              loading={isSyncing}
              onRequestConfirm={setConfirmRequest}
              onToast={showToast}
              onSave={async (payload) => {
                const updated = await savePanenToSheet(sheetMeta.spreadsheetId, payload);
                setPanenConfig(updated);
                showToast('Data Panen & RHPP berhasil disimpan ke DATA_PANEN_RHPP.');
              }}
            />
          )}
        </main>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />

      {/* Deep Analysis Modal */}
      <AiAnalyzeModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        moduleTitle={activeNavMeta.label}
        contextSummary={aiContextSummary}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
