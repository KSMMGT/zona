import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Link2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { SpreadsheetMeta } from '../types/mgt';
import type { DriveSpreadsheetFile } from '../services/sheetsApi';
import { extractSpreadsheetId } from '../utils/formatters';

interface AuthConnectViewProps {
  user: User | null;
  hasToken: boolean;
  authLoading: boolean;
  authError: string | null;
  discovering: boolean;
  discoveredFiles: DriveSpreadsheetFile[];
  onRefreshDriveFiles: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  connectedMeta: SpreadsheetMeta | null;
  savedUrlOrId: string;
  onConnectSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onCancelSwitch?: () => void;
}

export function AuthConnectView({
  user,
  hasToken,
  authLoading,
  authError,
  discovering,
  discoveredFiles,
  onRefreshDriveFiles,
  onSignIn,
  onSignOut,
  connectedMeta,
  savedUrlOrId,
  onConnectSpreadsheet,
  onCancelSwitch,
}: AuthConnectViewProps) {
  const [inputVal, setInputVal] = useState(savedUrlOrId || '');
  const [fileSearch, setFileSearch] = useState('');
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);

  const connectById = async (id: string) => {
    setConnectError(null);
    setConnectingId(id);
    try {
      await onConnectSpreadsheet(id);
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : 'Gagal menghubungkan spreadsheet.');
    } finally {
      setConnectingId(null);
    }
  };

  const handleManualConnect = async (e: FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(inputVal);
    if (!id) {
      setConnectError('URL atau Spreadsheet ID tidak valid.');
      return;
    }
    await connectById(id);
  };

  const filteredFiles = discoveredFiles.filter(
    (f) => !fileSearch.trim() || f.name.toLowerCase().includes(fileSearch.trim().toLowerCase())
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white font-display font-extrabold text-lg">
              IM
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-tight text-slate-900">
                INTEGRASI MGT
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Koneksi Otomatis Google Sheets · Sinkronisasi Real-Time
              </p>
            </div>
          </div>
          {onCancelSwitch && connectedMeta && (
            <button
              type="button"
              onClick={onCancelSwitch}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Kembali
            </button>
          )}
        </div>

        {!hasToken ? (
          <div className="pt-6 space-y-5">
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {user ? 'Masuk Kembali untuk Sinkronisasi' : 'Masuk dengan Akun Google'}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Setelah masuk, aplikasi otomatis mendeteksi dan menghubungkan file Google Sheets{' '}
                <strong className="font-semibold text-slate-800">INTEGRASI MGT</strong> dari Google Drive Anda secara langsung.
              </p>
            </div>

            {authError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {authError}
              </div>
            )}

            <div className="flex flex-col items-start gap-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {authLoading ? 'Menghubungkan...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Tanpa input tautan manual · setiap perubahan ke sheet tetap melalui konfirmasi.</span>
              </div>
            </div>
          </div>
        ) : discovering ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <RefreshCw className="h-7 w-7 animate-spin text-blue-600" />
            <div className="font-display text-sm font-bold text-slate-900">
              Menghubungkan Spreadsheet INTEGRASI MGT...
            </div>
            <p className="text-xs text-slate-500 max-w-sm">
              Mendeteksi file Google Sheets secara otomatis dari akun {user?.email}.
            </p>
          </div>
        ) : (
          <div className="pt-6 space-y-5">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || 'User'} className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    {(user?.displayName || user?.email || 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">{user?.displayName || 'Akun Google'}</div>
                  <div className="truncate text-xs text-slate-500">{user?.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>

            {connectError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {connectError}
              </div>
            )}

            {/* One-click Drive Spreadsheets List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-800">Pilih Google Spreadsheet Anda</div>
                  <div className="text-xs text-slate-500">Klik langsung untuk menghubungkan secara real-time</div>
                </div>
                <button
                  type="button"
                  onClick={onRefreshDriveFiles}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Muat Ulang
                </button>
              </div>

              {discoveredFiles.length > 5 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Cari nama spreadsheet di Google Drive..."
                    className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                {filteredFiles.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    Tidak ada spreadsheet ditemukan di Google Drive akun ini. Gunakan tautan manual di bawah jika file belum muncul.
                  </div>
                ) : (
                  filteredFiles.map((file) => {
                    const isCurrent = connectedMeta?.spreadsheetId === file.id;
                    const isConnecting = connectingId === file.id;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        disabled={Boolean(connectingId)}
                        onClick={() => connectById(file.id)}
                        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                          isCurrent ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900">{file.name}</div>
                            {file.modifiedTime && (
                              <div className="text-[11px] text-slate-400">
                                Diperbarui {new Date(file.modifiedTime).toLocaleDateString('id-ID')}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-xs font-semibold text-blue-600">
                          {isConnecting ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : isCurrent ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              Pilih <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Optional manual fallback */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowManual((v) => !v)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                {showManual ? 'Sembunyikan input tautan manual' : 'Atau masukkan URL / ID Spreadsheet secara manual'}
              </button>

              {showManual && (
                <form onSubmit={handleManualConnect} className="mt-2.5 flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={inputVal}
                      onChange={(e) => setInputVal(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                      className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-xs focus:border-blue-600 focus:outline-none"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={Boolean(connectingId)}
                    className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    Hubungkan
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
