import { getAccessToken, clearAccessToken } from './googleAuth';
import type { SpreadsheetMeta } from '../types/mgt';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_FILES_BASE = 'https://www.googleapis.com/drive/v3/files';

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

const MGT_SIGNATURE_TABS = new Set([
  'DASHBOARD MAPPING PER KECAMATAN',
  'PERF 26',
  'HITUNG EST PERFORM',
  'PLAN CI DES 26',
  'AMPUAN',
  'MAPPING',
  'POAC',
  'RESUME PROSPEK PER TS',
]);

export class AuthExpiredError extends Error {
  constructor(message = 'Sesi Google Sheets berakhir. Silakan masuk ulang.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export function colToLetter(col: number): string {
  let n = col;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function quoteSheetName(name: string): string {
  const escaped = name.replace(/'/g, "''");
  return `'${escaped}'`;
}

async function sheetsFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    throw new AuthExpiredError();
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    clearAccessToken();
    throw new AuthExpiredError();
  }

  if (!res.ok) {
    let errText = `Google Sheets API error (${res.status})`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json?.error?.message) errText = json.error.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(errText);
  }

  return (await res.json()) as T;
}

export async function listDriveSpreadsheets(): Promise<DriveSpreadsheetFile[]> {
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
    orderBy: 'modifiedTime desc',
    pageSize: '30',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });
  const data = await sheetsFetch<{ files?: DriveSpreadsheetFile[] }>(`${DRIVE_FILES_BASE}?${params.toString()}`);
  return data.files || [];
}

export async function autoDiscoverMgtSpreadsheet(): Promise<{
  matchedMeta: SpreadsheetMeta | null;
  files: DriveSpreadsheetFile[];
}> {
  const files = await listDriveSpreadsheets();
  if (!files.length) return { matchedMeta: null, files: [] };

  // Priority 1: Name contains both INTEGRASI and MGT (or exact INTEGRASI MGT)
  const scoreName = (name: string): number => {
    const u = name.toUpperCase();
    if (u.trim() === 'INTEGRASI MGT') return 100;
    if (u.includes('INTEGRASI') && u.includes('MGT')) return 90;
    if (u.includes('INTEGRASI')) return 60;
    if (u.includes('MGT')) return 50;
    return 0;
  };

  const ranked = [...files].sort((a, b) => scoreName(b.name) - scoreName(a.name));

  // Try top name-matched candidates first, verifying tabs
  for (const cand of ranked.slice(0, 6)) {
    try {
      const meta = await fetchSpreadsheetMeta(cand.id);
      const tabMatches = meta.sheets.filter((s) => MGT_SIGNATURE_TABS.has(s.title.toUpperCase())).length;
      if (tabMatches >= 2 || scoreName(cand.name) >= 90) {
        return { matchedMeta: meta, files };
      }
    } catch {
      // skip inaccessible candidate
    }
  }

  // Fallback: if there's any name match with score >= 50, connect to it
  const bestNamed = ranked.find((f) => scoreName(f.name) >= 50);
  if (bestNamed) {
    try {
      const meta = await fetchSpreadsheetMeta(bestNamed.id);
      return { matchedMeta: meta, files };
    } catch {
      // ignore
    }
  }

  return { matchedMeta: null, files };
}

export async function fetchSpreadsheetMeta(spreadsheetId: string): Promise<SpreadsheetMeta> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`;
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(url);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet',
    url: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
    })),
  };
}

export async function getRangeValues(
  spreadsheetId: string,
  range: string,
  valueRenderOption: 'FORMATTED_VALUE' | 'UNFORMATTED_VALUE' | 'FORMULA' = 'FORMATTED_VALUE'
): Promise<unknown[][]> {
  const params = new URLSearchParams({
    valueRenderOption,
    ...(valueRenderOption === 'UNFORMATTED_VALUE' ? { dateTimeRenderOption: 'SERIAL_NUMBER' } : {}),
  });
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?${params.toString()}`;
  const data = await sheetsFetch<{ values?: unknown[][] }>(url);
  return data.values || [];
}

export async function batchGetRangeValues(
  spreadsheetId: string,
  ranges: string[],
  valueRenderOption: 'FORMATTED_VALUE' | 'UNFORMATTED_VALUE' | 'FORMULA' = 'FORMATTED_VALUE'
): Promise<unknown[][][]> {
  const params = new URLSearchParams({
    valueRenderOption,
    ...(valueRenderOption === 'UNFORMATTED_VALUE' ? { dateTimeRenderOption: 'SERIAL_NUMBER' } : {}),
  });
  ranges.forEach((r) => params.append('ranges', r));
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params.toString()}`;
  const data = await sheetsFetch<{ valueRanges?: Array<{ values?: unknown[][] }> }>(url);
  return (data.valueRanges || []).map((vr) => vr.values || []);
}

export async function updateRangeValues(
  spreadsheetId: string,
  range: string,
  values: unknown[][],
  valueInputOption: 'USER_ENTERED' | 'RAW' = 'USER_ENTERED'
): Promise<void> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=${valueInputOption}`;
  await sheetsFetch(url, {
    method: 'PUT',
    body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
  });
}

export async function batchUpdateValues(
  spreadsheetId: string,
  data: Array<{ range: string; values: unknown[][] }>,
  valueInputOption: 'USER_ENTERED' | 'RAW' = 'USER_ENTERED'
): Promise<void> {
  if (!data.length) return;
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`;
  await sheetsFetch(url, {
    method: 'POST',
    body: JSON.stringify({ valueInputOption, data }),
  });
}

export async function appendRangeValues(
  spreadsheetId: string,
  range: string,
  values: unknown[][],
  valueInputOption: 'USER_ENTERED' | 'RAW' = 'USER_ENTERED'
): Promise<void> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=${valueInputOption}&insertDataOption=INSERT_ROWS`;
  await sheetsFetch(url, {
    method: 'POST',
    body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
  });
}

export async function clearRangeValues(spreadsheetId: string, range: string): Promise<void> {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`;
  await sheetsFetch(url, { method: 'POST', body: JSON.stringify({}) });
}

export async function ensureSheetExists(
  spreadsheetId: string,
  sheetTitle: string,
  headerRow?: string[]
): Promise<SpreadsheetMeta> {
  const meta = await fetchSpreadsheetMeta(spreadsheetId);
  const exists = meta.sheets.some((s) => s.title === sheetTitle);
  if (!exists) {
    const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`;
    await sheetsFetch(url, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: sheetTitle,
                gridProperties: { frozenRowCount: headerRow ? 1 : 0 },
              },
            },
          },
        ],
      }),
    });
    if (headerRow && headerRow.length > 0) {
      await updateRangeValues(
        spreadsheetId,
        `${quoteSheetName(sheetTitle)}!A1:${colToLetter(headerRow.length)}1`,
        [headerRow],
        'USER_ENTERED'
      );
    }
    return fetchSpreadsheetMeta(spreadsheetId);
  }
  return meta;
}
