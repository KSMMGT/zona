import {
  appendRangeValues,
  batchGetRangeValues,
  batchUpdateValues,
  clearRangeValues,
  colToLetter,
  ensureSheetExists,
  fetchSpreadsheetMeta,
  getRangeValues,
  quoteSheetName,
  updateRangeValues,
} from './sheetsApi';
import {
  TS_CANONICAL_ORDER,
  TS_FULLNAME_DEFAULTS,
  normalizeTsAlias,
  parseIndoNum,
  parseMonthInfo,
  serialToDate,
} from '../utils/formatters';
import type {
  AmpuanData,
  AmpuanItem,
  AmpuanTsSection,
  DashboardData,
  EstPerformData,
  MappingData,
  PanenConfigData,
  PerfData,
  PlanCiData,
  PlanCiWeek,
  PoacData,
  ResumeProspekData,
  ResumeProspekDetailItem,
  ResumeProspekMatrixRow,
  ResumeProspekTsRow,
  SavedPanenFlock,
  SpreadsheetMeta,
  TsProfileBundle,
  WeeklyPlanBlock,
  WeeklyPlanConfig,
  WeeklyPlanMap,
} from '../types/mgt';

function cellStr(grid: unknown[][], r: number, c: number): string {
  const row = grid[r];
  if (!row || c >= row.length || row[c] === undefined || row[c] === null) return '';
  return String(row[c]);
}

function cellRaw(grid: unknown[][], r: number, c: number): unknown {
  const row = grid[r];
  if (!row || c >= row.length) return '';
  return row[c] ?? '';
}

function padRowStr(row: unknown[] | undefined, len: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < len; i++) {
    out.push(row && row[i] !== undefined && row[i] !== null ? String(row[i]) : '');
  }
  return out;
}

function padRowRaw(row: unknown[] | undefined, len: number): unknown[] {
  const out: unknown[] = [];
  for (let i = 0; i < len; i++) {
    out.push(row && row[i] !== undefined && row[i] !== null ? row[i] : '');
  }
  return out;
}

function findSheetByHint(meta: SpreadsheetMeta, exact: string, contains?: string): string | null {
  const exactMatch = meta.sheets.find((s) => s.title === exact);
  if (exactMatch) return exactMatch.title;
  const ciExact = meta.sheets.find((s) => s.title.toUpperCase() === exact.toUpperCase());
  if (ciExact) return ciExact.title;
  if (contains) {
    const partial = meta.sheets.find((s) => s.title.toUpperCase().includes(contains.toUpperCase()));
    if (partial) return partial.title;
  }
  return null;
}

// ==========================================
// 1. DASHBOARD MAPPING PER KECAMATAN
// ==========================================
export async function loadDashboardData(spreadsheetId: string): Promise<DashboardData> {
  const sheet = quoteSheetName('DASHBOARD MAPPING PER KECAMATAN');
  const values = await getRangeValues(spreadsheetId, `${sheet}!A1:V250`, 'FORMATTED_VALUE');

  const kpis = {
    totalPopulasi: cellStr(values, 5, 1) || '0',
    totalPlasma: cellStr(values, 5, 4) || '0',
    kecamatanAktif: cellStr(values, 5, 7) || '0',
  };

  const topWilayah = [];
  for (let r = 10; r <= 14; r++) {
    if (cellStr(values, r, 2)) {
      topWilayah.push({
        rank: cellStr(values, r, 1),
        nama: cellStr(values, r, 2),
        populasi: cellStr(values, r, 3),
        plasma: cellStr(values, r, 4),
      });
    }
  }

  const topKemitraan = [];
  for (let r = 18; r <= 22; r++) {
    if (cellStr(values, r, 2)) {
      topKemitraan.push({
        rank: cellStr(values, r, 1),
        nama: cellStr(values, r, 2),
        populasi: cellStr(values, r, 3),
        plasma: cellStr(values, r, 4),
      });
    }
  }

  const rekapKecamatan = [];
  for (let r = 3; r <= 24; r++) {
    if (cellStr(values, r, 13)) {
      rekapKecamatan.push({
        nama: cellStr(values, r, 13),
        populasi: cellStr(values, r, 14),
        plasma: cellStr(values, r, 15),
      });
    }
  }

  const rekapKemitraan = [];
  for (let r = 3; r < values.length; r++) {
    if (cellStr(values, r, 19)) {
      rekapKemitraan.push({
        nama: cellStr(values, r, 19),
        populasi: cellStr(values, r, 20),
        plasma: cellStr(values, r, 21),
      });
    }
  }

  const daftarKemitraan: string[] = [];
  for (let r = 3; r <= 22; r++) {
    const k = cellStr(values, r, 17).trim();
    if (k) daftarKemitraan.push(k);
  }
  if (!daftarKemitraan.length) daftarKemitraan.push('SEMUA');

  const filterState = {
    kecamatan: cellStr(values, 29, 2) || '1. PARANG',
    kemitraan: cellStr(values, 29, 3) || 'SEMUA',
    ringkasanPlasma: cellStr(values, 29, 4) || '',
    ringkasanPopulasi: cellStr(values, 29, 6) || '',
  };

  const daftarPlasma = [];
  for (let r = 33; r < values.length; r++) {
    if (cellStr(values, r, 2)) {
      daftarPlasma.push({
        no: cellStr(values, r, 1),
        nama: cellStr(values, r, 2),
        populasi: cellStr(values, r, 3),
        telp: cellStr(values, r, 4),
        kemitraan: cellStr(values, r, 5),
        kabupaten: cellStr(values, r, 6),
        kecamatan: cellStr(values, r, 7),
        desa: cellStr(values, r, 8),
      });
    }
  }

  return {
    kpis,
    topWilayah,
    topKemitraan,
    rekapKecamatan,
    rekapKemitraan,
    daftarKemitraan,
    filterState,
    daftarPlasma,
  };
}

export async function updateDashboardFilterInSheet(
  spreadsheetId: string,
  kecamatan: string,
  kemitraan: string
): Promise<DashboardData> {
  const sheet = quoteSheetName('DASHBOARD MAPPING PER KECAMATAN');
  await updateRangeValues(spreadsheetId, `${sheet}!C30:D30`, [[kecamatan, kemitraan]], 'USER_ENTERED');
  return loadDashboardData(spreadsheetId);
}

// ==========================================
// 2. PLAN CI DES 26
// ==========================================
export async function loadPlanCiData(spreadsheetId: string): Promise<PlanCiData> {
  const sheet = quoteSheetName('PLAN CI DES 26');
  const range = `${sheet}!A1:W250`;
  const [values, formulas] = await Promise.all([
    getRangeValues(spreadsheetId, range, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'FORMULA'),
  ]);

  if (!values.length) return { weeks: [], ipColIndex: 9 };

  let ipCol = -1;
  const scanLimit = Math.min(values.length, 15);
  for (let r = 0; r < scanLimit; r++) {
    const row = values[r] || [];
    for (let c = 0; c < Math.max(row.length, 23); c++) {
      const h = cellStr(values, r, c).trim().toUpperCase();
      if (['IP', 'POINT IP', 'POIN IP', 'EST IP', 'IP STD', 'RECORD IP'].includes(h)) {
        ipCol = c;
        break;
      }
    }
    if (ipCol !== -1) break;
  }
  if (ipCol === -1) {
    for (let r = 0; r < scanLimit; r++) {
      for (let c = 0; c < 23; c++) {
        const h = cellStr(values, r, c).trim().toUpperCase();
        if (/\bIP\b/.test(h) && !h.includes('SLIP') && !h.includes('SHIP')) {
          ipCol = c;
          break;
        }
      }
      if (ipCol !== -1) break;
    }
  }
  if (ipCol === -1) {
    const candidates = [9, 14, 17, 18, 19, 22];
    for (const col of candidates) {
      let count = 0;
      for (let r = 2; r < values.length; r++) {
        const fl = cellStr(values, r, 10).trim();
        const v = parseIndoNum(cellStr(values, r, col));
        if (fl && v >= 150 && v <= 600) count++;
      }
      if (count >= 2) {
        ipCol = col;
        break;
      }
    }
  }
  if (ipCol === -1) ipCol = 9;

  const weeks: PlanCiWeek[] = [];
  let currentWeek: PlanCiWeek | null = null;

  const isFormulaAt = (r: number, c: number) => cellStr(formulas, r, c).startsWith('=');

  for (let r = 0; r < values.length; r++) {
    const colH = cellStr(values, r, 7).trim();
    if (colH.toUpperCase().startsWith('MINGGU')) {
      currentWeek = {
        title: colH,
        kodeMinggu: cellStr(values, r, 5).trim(),
        fluktuasi: '',
        totalBox: '0',
        items: [],
      };
      weeks.push(currentWeek);
      continue;
    }
    if (!currentWeek) continue;
    if (colH.toUpperCase() === 'TOTAL') {
      currentWeek.totalBox = cellStr(values, r, 11).trim() || '0';
      currentWeek = null;
      continue;
    }
    const fCol = cellStr(values, r, 5).trim();
    if (fCol.includes('%') && !currentWeek.fluktuasi) currentWeek.fluktuasi = fCol;

    const flok = cellStr(values, r, 10).trim();
    const ipDisp = cellStr(values, r, ipCol).replace('#REF!', '-').replace('#N/A', '-').trim();
    if (colH || flok) {
      const tsStr = cellStr(values, r, 15).trim();
      currentWeek.items.push({
        rowNumber: r + 1,
        siklus: cellStr(values, r, 6).trim(),
        tglRencana: colH,
        grade: cellStr(values, r, 8).trim(),
        ip: ipDisp,
        flok,
        box: cellStr(values, r, 11).trim(),
        doc: cellStr(values, r, 12).trim(),
        feed: cellStr(values, r, 13).trim(),
        ts: tsStr,
        tsKey: normalizeTsAlias(tsStr),
        density: cellStr(values, r, 16).trim(),
        kelistrikan: cellStr(values, r, 20).replace('#REF!', '-').trim(),
        perkandangan: cellStr(values, r, 21).replace('#REF!', '-').trim(),
        hasFormula: {
          siklus: isFormulaAt(r, 6),
          tglRencana: isFormulaAt(r, 7),
          grade: isFormulaAt(r, 8),
          ip: isFormulaAt(r, ipCol),
          flok: isFormulaAt(r, 10),
          box: isFormulaAt(r, 11),
          doc: isFormulaAt(r, 12),
          feed: isFormulaAt(r, 13),
          ts: isFormulaAt(r, 15),
          density: isFormulaAt(r, 16),
          kelistrikan: isFormulaAt(r, 20),
          perkandangan: isFormulaAt(r, 21),
        },
      });
    }
  }

  return { weeks, ipColIndex: ipCol };
}

export async function updatePlanCiRowInSheet(
  spreadsheetId: string,
  rowNumber: number,
  ipColIndex: number,
  changes: Record<string, string>
): Promise<PlanCiData> {
  const sheet = quoteSheetName('PLAN CI DES 26');
  const ipColOneBased = ipColIndex >= 0 ? ipColIndex + 1 : 10;
  const colMap: Record<string, number> = {
    siklus: 7,
    tglRencana: 8,
    grade: 9,
    ip: ipColOneBased,
    flok: 11,
    box: 12,
    doc: 13,
    feed: 14,
    ts: 16,
    density: 17,
    kelistrikan: 21,
    perkandangan: 22,
  };

  const batch: Array<{ range: string; values: unknown[][] }> = [];
  Object.entries(changes).forEach(([key, val]) => {
    const col = colMap[key];
    if (!col) return;
    const strVal = String(val ?? '').trim();
    let finalVal: unknown = strVal;
    if (['box', 'ip', 'siklus', 'density'].includes(key) && strVal !== '') {
      const num = Number(strVal.replace(',', '.'));
      if (!isNaN(num)) finalVal = num;
    }
    batch.push({
      range: `${sheet}!${colToLetter(col)}${rowNumber}`,
      values: [[finalVal]],
    });
  });

  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
  return loadPlanCiData(spreadsheetId);
}

// ==========================================
// 3. AMPUAN (AV36:BG129 — 3 BLOK TS x 4 KOLOM)
// ==========================================
export async function loadAmpuanData(spreadsheetId: string): Promise<AmpuanData> {
  const sheet = quoteSheetName('AMPUAN');
  const range = `${sheet}!AV36:BG129`;
  const [dispValues, rawValues, formulas] = await Promise.all([
    getRangeValues(spreadsheetId, range, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'UNFORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'FORMULA'),
  ]);

  const startRow = 36;
  const numRows = 94;
  const tsSections: AmpuanTsSection[] = [];
  const allItems: AmpuanItem[] = [];
  const globalGradeCounts: Record<string, number> = {};
  const gradePopTotals: Record<string, number> = {};

  for (let b = 0; b < 3; b++) {
    const col0 = b * 4;
    let curSection: AmpuanTsSection | null = null;

    for (let r = 0; r < numRows; r++) {
      const c0 = cellStr(dispValues, r, col0).trim();
      const c1 = cellStr(dispValues, r, col0 + 1).trim();
      const c2 = cellStr(dispValues, r, col0 + 2).trim();
      const c3 = cellStr(dispValues, r, col0 + 3).trim();
      const rawPop = cellRaw(rawValues, r, col0 + 2);

      if (c0.toUpperCase() === 'NO' && c1.toUpperCase().includes('FLOK')) {
        let tsName = '';
        for (let back = 1; back <= 2; back++) {
          if (r - back >= 0) {
            const cand = [
              cellStr(dispValues, r - back, col0),
              cellStr(dispValues, r - back, col0 + 1),
              cellStr(dispValues, r - back, col0 + 2),
              cellStr(dispValues, r - back, col0 + 3),
            ]
              .map((x) => x.trim())
              .filter(Boolean)
              .join(' ');
            if (cand && !cand.toUpperCase().includes('FLOK') && !/^\d+$/.test(cand)) {
              tsName = cand;
              break;
            }
          }
        }
        const resolvedTs = tsName || `TS ${b + 1}`;
        curSection = {
          ts: resolvedTs,
          tsKey: normalizeTsAlias(resolvedTs),
          blockIndex: b,
          headerRow: startRow + r,
          items: [],
          sheetTotalPop: 0,
          calcTotalPop: 0,
          gradeCounts: {},
        };
        tsSections.push(curSection);
        continue;
      }

      if (!curSection) continue;

      if (c0 === '' && c1 === '' && c3 === '' && c2 !== '') {
        curSection.sheetTotalPop = typeof rawPop === 'number' ? rawPop : parseIndoNum(c2);
        curSection = null;
        continue;
      }

      if (c1 === '') continue;

      let popNum = 0;
      let hasPop = false;
      if (typeof rawPop === 'number' && !isNaN(rawPop)) {
        popNum = rawPop;
        hasPop = true;
      } else if (c2 !== '') {
        const parsed = parseIndoNum(c2);
        if (!isNaN(parsed)) {
          popNum = parsed;
          hasPop = true;
        }
      }

      const gradeClean = c3.toUpperCase();
      if (gradeClean !== '') {
        curSection.gradeCounts[gradeClean] = (curSection.gradeCounts[gradeClean] || 0) + 1;
        globalGradeCounts[gradeClean] = (globalGradeCounts[gradeClean] || 0) + 1;
        gradePopTotals[gradeClean] = (gradePopTotals[gradeClean] || 0) + popNum;
      }

      curSection.calcTotalPop += popNum;

      const item: AmpuanItem = {
        rowNumber: startRow + r,
        blockIndex: b,
        no: c0,
        ts: curSection.ts,
        tsKey: curSection.tsKey,
        namaFlok: c1,
        populasi: popNum,
        populasiDisp: c2,
        hasPop,
        grade: gradeClean,
        hasFormula: {
          namaFlok: cellStr(formulas, r, col0 + 1).startsWith('='),
          populasi: cellStr(formulas, r, col0 + 2).startsWith('='),
          grade: cellStr(formulas, r, col0 + 3).startsWith('='),
        },
      };
      curSection.items.push(item);
      allItems.push(item);
    }
  }

  tsSections.sort((a, b) => a.headerRow - b.headerRow || a.blockIndex - b.blockIndex);
  const tsOrderMap: Record<string, number> = {};
  tsSections.forEach((sec, idx) => {
    tsOrderMap[sec.ts] = idx;
  });

  allItems.sort((a, b) => {
    const ta = tsOrderMap[a.ts] ?? 99;
    const tb = tsOrderMap[b.ts] ?? 99;
    if (ta !== tb) return ta - tb;
    return (Number(a.no) || 0) - (Number(b.no) || 0);
  });

  const totalPopulasi = allItems.reduce((acc, it) => acc + (it.populasi || 0), 0);
  const flokAktifPop = allItems.filter((it) => it.hasPop && it.populasi > 0).length;
  const bidikanCount = allItems.filter((it) => it.grade === 'BIDIKAN').length;

  return {
    rangeLabel: 'AV36:BG129',
    tsSections,
    items: allItems,
    summary: {
      totalPopulasi,
      totalData: allItems.length,
      flokAktifPop,
      bidikanCount,
      totalTs: tsSections.length,
      gradeCounts: globalGradeCounts,
      gradePopTotals,
    },
  };
}

export async function updateAmpuanRowInSheet(
  spreadsheetId: string,
  rowNumber: number,
  blockIndex: number,
  changes: { namaFlok?: string; populasi?: string; grade?: string }
): Promise<AmpuanData> {
  const sheet = quoteSheetName('AMPUAN');
  const baseCol = 48 + blockIndex * 4;
  const batch: Array<{ range: string; values: unknown[][] }> = [];

  if (changes.namaFlok !== undefined) {
    batch.push({
      range: `${sheet}!${colToLetter(baseCol + 1)}${rowNumber}`,
      values: [[changes.namaFlok.trim()]],
    });
  }
  if (changes.populasi !== undefined) {
    const pStr = changes.populasi.trim();
    const pVal = pStr === '' ? '' : parseIndoNum(pStr);
    batch.push({
      range: `${sheet}!${colToLetter(baseCol + 2)}${rowNumber}`,
      values: [[pVal]],
    });
  }
  if (changes.grade !== undefined) {
    batch.push({
      range: `${sheet}!${colToLetter(baseCol + 3)}${rowNumber}`,
      values: [[changes.grade.trim().toUpperCase()]],
    });
  }

  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
  return loadAmpuanData(spreadsheetId);
}

// ==========================================
// 4. PERF 26 (B3:AE102)
// ==========================================
export async function loadPerfData(spreadsheetId: string): Promise<PerfData> {
  const sheet = quoteSheetName('PERF 26');
  const range = `${sheet}!B3:AE102`;
  const [displayValues, rawValues] = await Promise.all([
    getRangeValues(spreadsheetId, range, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'UNFORMATTED_VALUE'),
  ]);

  if (!displayValues.length) return { headers: [], rows: [] };
  const fullHeaders = padRowStr(displayValues[0], 30);
  const hiddenIdx = new Set([5, 18, 19, 27]);
  const visibleIndices: number[] = [];
  for (let c = 0; c < fullHeaders.length; c++) {
    if (!hiddenIdx.has(c)) visibleIndices.push(c);
  }
  const headers = visibleIndices.map((c) => fullHeaders[c]);

  let tsIndex = fullHeaders.findIndex((h) => h.trim().toUpperCase() === 'TS');
  if (tsIndex === -1) tsIndex = 23;
  let phIndex = fullHeaders.findIndex((h) => h.trim().toUpperCase() === 'PH');
  if (phIndex === -1) phIndex = 29;
  let ipIndex = fullHeaders.findIndex((h) => h.trim().toUpperCase().includes('EST IP'));
  if (ipIndex === -1) ipIndex = 17;
  let docIndex = fullHeaders.findIndex((h) => {
    const u = h.trim().toUpperCase();
    return u === 'DOC' || u === 'JENIS DOC' || u === 'STRAIN' || u === 'BOX DOC' || (u.includes('DOC') && !u.includes('TGL') && !u.includes('HARGA'));
  });
  if (docIndex === -1) docIndex = 24;
  let pakanIndex = fullHeaders.findIndex((h) => {
    const u = h.trim().toUpperCase();
    return u === 'PAKAN' || u === 'JENIS PAKAN' || u === 'MERK PAKAN' || u === 'CODE PAKAN' || (u.includes('PAKAN') && !u.includes('TONASE') && !u.includes('SAK'));
  });
  if (pakanIndex === -1) pakanIndex = 25;
  let statusIndex = fullHeaders.findIndex((h) => {
    const u = h.trim().toUpperCase();
    return u === 'STATUS' || u.includes('STATUS');
  });
  if (statusIndex === -1) statusIndex = 28;

  const dateColCandidates: number[] = [];
  fullHeaders.forEach((h, idx) => {
    const up = h.trim().toUpperCase();
    if (up.includes('EST TGL FINAL') || up.includes('TGL FINAL')) dateColCandidates.unshift(idx);
    else if (up.includes('TGL') || up.includes('TANGGAL')) dateColCandidates.push(idx);
  });
  if (!dateColCandidates.length) dateColCandidates.push(3, 2);

  const rows = [];
  for (let i = 1; i < displayValues.length; i++) {
    const fullRow = padRowStr(displayValues[i], 30);
    const fullRaw = padRowRaw(rawValues[i], 30);
    const actualRowNum = i + 3;
    const labelNo = fullRow[0].trim().toUpperCase();
    const flok = fullRow[1].trim();
    if (actualRowNum === 102 || labelNo === 'TOTAL' || !flok) continue;

    const cells = visibleIndices.map((c) => fullRow[c]);
    const rawCells = visibleIndices.map((c) =>
      typeof fullRaw[c] === 'number' && !isNaN(fullRaw[c] as number) ? (fullRaw[c] as number) : ''
    );

    const ipRaw = fullRaw[ipIndex];
    const ipNum = typeof ipRaw === 'number' && !isNaN(ipRaw) ? ipRaw : parseIndoNum(fullRow[ipIndex]);

    let bInfo = { key: '', label: '' };
    for (const cIdx of dateColCandidates) {
      bInfo = parseMonthInfo(fullRaw[cIdx], fullRow[cIdx]);
      if (bInfo.key) break;
    }

    rows.push({
      rowNumber: actualRowNum,
      cells,
      rawCells,
      tsRaw: fullRow[tsIndex].trim(),
      ts: normalizeTsAlias(fullRow[tsIndex]),
      ph: fullRow[phIndex].trim(),
      doc: fullRow[docIndex].trim(),
      pakan: fullRow[pakanIndex].trim(),
      status: fullRow[statusIndex].trim(),
      ipNum,
      bulanKey: bInfo.key,
      bulanLabel: bInfo.label,
    });
  }

  return { headers, rows };
}

// ==========================================
// 5. HITUNG EST PERFORM (G1:S26 + AR2:AS14)
// ==========================================
export async function loadEstPerformData(spreadsheetId: string): Promise<EstPerformData> {
  const sheet = quoteSheetName('HITUNG EST PERFORM');
  const [dispArr, rawArr] = await Promise.all([
    batchGetRangeValues(spreadsheetId, [`${sheet}!G1:S26`, `${sheet}!AR2:AS14`], 'FORMATTED_VALUE'),
    batchGetRangeValues(spreadsheetId, [`${sheet}!G1:S26`], 'UNFORMATTED_VALUE'),
  ]);

  const displayValues = dispArr[0] || [];
  const feedDisp = dispArr[1] || [];
  const rawValues = rawArr[0] || [];
  const headers = padRowStr(displayValues[0], 13);

  const rows = [];
  for (let r = 1; r <= 15; r++) {
    const disp = padRowStr(displayValues[r], 13);
    const raw = padRowRaw(rawValues[r], 13);
    if (!disp[0] && !disp[2] && !disp[7] && !disp[9] && !disp[11]) continue;
    rows.push({
      rowNumber: r + 1,
      cells: disp,
      rawG: typeof raw[0] === 'number' ? raw[0] : '',
      rawI: typeof raw[2] === 'number' ? raw[2] : '',
      rawN: typeof raw[7] === 'number' ? raw[7] : '',
      rawP: typeof raw[9] === 'number' ? raw[9] : '',
      rawR: typeof raw[11] === 'number' ? raw[11] : '',
    });
  }

  const toPctInput = (raw: unknown, disp: string) => {
    if (typeof raw === 'number' && !isNaN(raw)) {
      return disp.includes('%') ? Math.round(raw * 10000) / 100 : raw;
    }
    return '';
  };

  const noteData = {
    pbbhPct: toPctInput(cellRaw(rawValues, 18, 4), cellStr(displayValues, 18, 4)),
    fiPct: toPctInput(cellRaw(rawValues, 19, 4), cellStr(displayValues, 19, 4)),
    depl: typeof cellRaw(rawValues, 20, 4) === 'number' ? (cellRaw(rawValues, 20, 4) as number) : '',
    ovk: typeof cellRaw(rawValues, 21, 4) === 'number' ? (cellRaw(rawValues, 21, 4) as number) : '',
    komposisi: [23, 24, 25].map((rIdx) => ({
      rowNumber: rIdx + 1,
      jenis: cellStr(displayValues, rIdx, 2),
      harga: cellStr(displayValues, rIdx, 3),
      persen: typeof cellRaw(rawValues, rIdx, 4) === 'number' ? (cellRaw(rawValues, rIdx, 4) as number) : '',
    })),
  };

  const feedOptions = feedDisp
    .map((r) => ({
      nama: String(r[0] || '').trim(),
      harga: String(r[1] || '').trim(),
    }))
    .filter((f) => Boolean(f.nama));

  return { headers, rows, noteData, feedOptions };
}

export async function updateEstPerformRowInSheet(
  spreadsheetId: string,
  rowNumber: number,
  vals: { g: string; i: string; n: string; p: string; r: string }
): Promise<EstPerformData> {
  const sheet = quoteSheetName('HITUNG EST PERFORM');
  const batch: Array<{ range: string; values: unknown[][] }> = [];
  const pushNum = (colLetter: string, raw: string) => {
    if (raw !== '' && !isNaN(Number(raw))) {
      batch.push({ range: `${sheet}!${colLetter}${rowNumber}`, values: [[Number(raw)]] });
    }
  };
  pushNum('G', vals.g);
  pushNum('I', vals.i);
  pushNum('N', vals.n);
  pushNum('P', vals.p);
  pushNum('R', vals.r);
  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
  return loadEstPerformData(spreadsheetId);
}

export async function updateEstPerformNoteInSheet(
  spreadsheetId: string,
  note: {
    pbbhPct: string;
    fiPct: string;
    depl: string;
    ovk: string;
    komposisi: Array<{ rowNumber: number; jenis: string; persen: string }>;
  }
): Promise<EstPerformData> {
  const sheet = quoteSheetName('HITUNG EST PERFORM');
  const batch: Array<{ range: string; values: unknown[][] }> = [];

  if (note.pbbhPct !== '' && !isNaN(Number(note.pbbhPct))) {
    batch.push({ range: `${sheet}!K19`, values: [[`${note.pbbhPct}%`]] });
  }
  if (note.fiPct !== '' && !isNaN(Number(note.fiPct))) {
    batch.push({ range: `${sheet}!K20`, values: [[`${note.fiPct}%`]] });
  }
  if (note.depl !== '' && !isNaN(Number(note.depl))) {
    batch.push({ range: `${sheet}!K21`, values: [[Number(note.depl)]] });
  }
  if (note.ovk !== '' && !isNaN(Number(note.ovk))) {
    batch.push({ range: `${sheet}!K22`, values: [[Number(note.ovk)]] });
  }
  note.komposisi.forEach((item) => {
    if (item.rowNumber >= 24 && item.rowNumber <= 26) {
      batch.push({ range: `${sheet}!I${item.rowNumber}`, values: [[item.jenis || '']] });
      if (item.persen !== '' && !isNaN(Number(item.persen))) {
        batch.push({ range: `${sheet}!K${item.rowNumber}`, values: [[Number(item.persen)]] });
      }
    }
  });

  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
  return loadEstPerformData(spreadsheetId);
}

// ==========================================
// 6. POAC
// ==========================================
export async function loadPoacData(spreadsheetId: string): Promise<PoacData> {
  const sheet = quoteSheetName('POAC');
  const range = `${sheet}!A2:H300`;
  const [displayValues, rawValues] = await Promise.all([
    getRangeValues(spreadsheetId, range, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'UNFORMATTED_VALUE'),
  ]);

  if (!displayValues.length) return { headers: [], rows: [] };
  const headers = padRowStr(displayValues[0], 8);
  const rows = [];
  let lastFlok = '';
  let lastPlanning = '';

  for (let i = 1; i < displayValues.length; i++) {
    const disp = padRowStr(displayValues[i], 8);
    const raw = padRowRaw(rawValues[i], 8);
    if (!disp[0] && !disp[1] && !disp[2] && !disp[3] && !disp[4]) continue;

    if (disp[0].trim()) {
      lastFlok = disp[0].trim();
      lastPlanning = disp[1].trim();
    } else if (disp[1].trim()) {
      lastPlanning = disp[1].trim();
    }

    const checked = raw[5] === true || disp[5].toUpperCase() === 'TRUE';
    let progNum: number | string = '';
    if (typeof raw[6] === 'number' && !isNaN(raw[6])) {
      progNum = raw[6] <= 1 && disp[6].includes('%') ? Math.round(raw[6] * 100) : Math.round(raw[6]);
    }

    rows.push({
      rowNumber: i + 2,
      cells: disp,
      effectiveFlok: lastFlok,
      effectivePlanning: lastPlanning,
      isSubFlok: !disp[0].trim(),
      checked,
      progres: progNum,
    });
  }

  return { headers, rows };
}

export async function updatePoacRowInSheet(
  spreadsheetId: string,
  rowNumber: number,
  isChecked: boolean,
  progresVal: string | number
): Promise<PoacData> {
  const sheet = quoteSheetName('POAC');
  const formulaH = await getRangeValues(spreadsheetId, `${sheet}!H${rowNumber}`, 'FORMULA');
  const hasStatusFormula = cellStr(formulaH, 0, 0).startsWith('=');

  const batch: Array<{ range: string; values: unknown[][] }> = [
    { range: `${sheet}!F${rowNumber}`, values: [[Boolean(isChecked)]] },
  ];

  let progNum: number | '' = '';
  if (progresVal !== '' && progresVal !== null && progresVal !== undefined && !isNaN(Number(progresVal))) {
    progNum = Math.max(0, Math.min(100, Number(progresVal)));
    batch.push({ range: `${sheet}!G${rowNumber}`, values: [[`${progNum}%`]] });
  } else {
    batch.push({ range: `${sheet}!G${rowNumber}`, values: [['']] });
  }

  if (!hasStatusFormula) {
    let newStatus = 'Berjalan';
    if (isChecked || progNum === 100) newStatus = 'Selesai';
    else if (progNum !== '' && progNum > 0) newStatus = `Berjalan (${progNum}%)`;
    batch.push({ range: `${sheet}!H${rowNumber}`, values: [[newStatus]] });
  }

  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
  return loadPoacData(spreadsheetId);
}

export async function appendPoacToSheet(
  spreadsheetId: string,
  data: {
    namaFlok: string;
    planning: string;
    organizing: string;
    actuating: string;
    control: string;
    progres: number;
  }
): Promise<void> {
  const sheet = quoteSheetName('POAC');
  const progNum = Math.max(0, Math.min(100, Number(data.progres) || 0));
  const status = progNum >= 100 ? 'Selesai' : progNum > 0 ? `Berjalan (${progNum}%)` : 'Berjalan';
  await appendRangeValues(
    spreadsheetId,
    `${sheet}!A:H`,
    [[
      data.namaFlok.trim(),
      data.planning.trim(),
      data.organizing.trim(),
      data.actuating.trim(),
      data.control.trim(),
      false,
      progNum > 0 ? `${progNum}%` : '',
      status,
    ]],
    'USER_ENTERED'
  );
}

// ==========================================
// 7. MAPPING
// ==========================================
export async function loadMappingData(spreadsheetId: string): Promise<MappingData> {
  const sheet = quoteSheetName('MAPPING');
  const range = `${sheet}!A1:Y500`;
  const [displayValues, rawValues] = await Promise.all([
    getRangeValues(spreadsheetId, range, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, range, 'UNFORMATTED_VALUE'),
  ]);

  if (!displayValues.length) return { headers: [], rows: [] };
  const colCount = Math.min(displayValues[0].length, 25);
  const headers = padRowStr(displayValues[0], colCount);
  const colTglIdx = headers.findIndex((h) => h.trim().toUpperCase() === 'TANGGAL PROSPEK TERBARU');

  const rows = [];
  for (let i = 1; i < displayValues.length; i++) {
    const row = padRowStr(displayValues[i], colCount);
    if (!row[0] && !row[2]) continue;

    let tglIso = '';
    if (colTglIdx >= 0) {
      const rawDate = cellRaw(rawValues, i, colTglIdx);
      if (typeof rawDate === 'number') {
        const dt = serialToDate(rawDate);
        if (dt) {
          tglIso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
        }
      } else {
        tglIso = row[colTglIdx] || '';
      }
    }

    rows.push({
      rowNumber: i + 1,
      cells: row,
      tglIso,
    });
  }

  return { headers, rows };
}

export async function updateMappingRowInSheet(
  spreadsheetId: string,
  headers: string[],
  rowNumber: number,
  tglProspekBaru: string,
  umurBaru: string
): Promise<void> {
  const sheet = quoteSheetName('MAPPING');
  const colTgl = headers.findIndex((h) => h.trim().toUpperCase() === 'TANGGAL PROSPEK TERBARU') + 1;
  const colUmur = headers.findIndex((h) => h.trim().toUpperCase() === 'UMUR') + 1;
  if (colTgl === 0 || colUmur === 0) throw new Error('Kolom Tanggal Prospek Terbaru atau Umur tidak ditemukan.');

  const batch: Array<{ range: string; values: unknown[][] }> = [
    { range: `${sheet}!${colToLetter(colTgl)}${rowNumber}`, values: [[tglProspekBaru]] },
    {
      range: `${sheet}!${colToLetter(colUmur)}${rowNumber}`,
      values: [[umurBaru !== '' && !isNaN(Number(umurBaru)) ? Number(umurBaru) : umurBaru]],
    },
  ];
  await batchUpdateValues(spreadsheetId, batch, 'USER_ENTERED');
}

// ==========================================
// 8. RESUME PROSPEK PER TS
// ==========================================
export async function loadResumeProspekData(
  spreadsheetId: string,
  meta?: SpreadsheetMeta
): Promise<ResumeProspekData> {
  const spMeta = meta || (await fetchSpreadsheetMeta(spreadsheetId));
  const sheetName = findSheetByHint(spMeta, 'RESUME PROSPEK PER TS', 'RESUME PROSPEK');
  if (!sheetName) {
    return {
      tsRows: [],
      totalRow: null,
      weekHeaders: [],
      matrixRows: [],
      matrixTotalRow: null,
      detailItems: [],
    };
  }

  const sheet = quoteSheetName(sheetName);
  const [disp, raw] = await Promise.all([
    getRangeValues(spreadsheetId, `${sheet}!A1:Z80`, 'FORMATTED_VALUE'),
    getRangeValues(spreadsheetId, `${sheet}!A1:Z80`, 'UNFORMATTED_VALUE'),
  ]);

  const toPctVal = (rVal: unknown, dVal: string) => {
    if (typeof rVal === 'number' && !isNaN(rVal)) {
      return dVal.includes('%') ? Math.round(rVal * 1000) / 10 : rVal;
    }
    return parseIndoNum(dVal);
  };

  let mainHeaderIdx = -1;
  let mainTsCol = 0;
  let matrixHeaderIdx = -1;
  let matrixTsCol = 0;

  for (let r = 0; r < disp.length; r++) {
    const row = disp[r] || [];
    for (let c = 0; c < row.length; c++) {
      if (String(row[c] || '').trim().toUpperCase() === 'NAMA TS') {
        if (mainHeaderIdx === -1) {
          mainHeaderIdx = r;
          mainTsCol = c;
        } else if (matrixHeaderIdx === -1) {
          matrixHeaderIdx = r;
          matrixTsCol = c;
        }
        break;
      }
    }
  }

  const tsRows: ResumeProspekTsRow[] = [];
  let totalRow: ResumeProspekTsRow | null = null;

  if (mainHeaderIdx !== -1) {
    const hdr = disp[mainHeaderIdx] || [];
    const findMainCol = (keywords: string[], fallbackOffset: number) => {
      for (const kw of keywords) {
        for (let c = mainTsCol + 1; c < hdr.length; c++) {
          const h = String(hdr[c] || '').trim().toUpperCase();
          if (h && h.includes(kw)) return c;
        }
      }
      return mainTsCol + fallbackOffset;
    };

    const cTotProsp = findMainCol(['TOTAL PROSPEK'], 1);
    const cFreq = findMainCol(['FREKUENSI', 'FREQ'], 2);
    const cMinat = findMainCol(['MINAT'], 3);
    const cPotensial = findMainCol(['POTENSIAL'], 4);
    const cTotPop = findMainCol(['TOTAL POPULASI'], 5);
    const cAvgPop = findMainCol(['RATA-RATA POPULASI', 'RATA POPULASI'], 6);
    const cKunj = findMainCol(['KUNJUNGAN'], 7);
    const cKontrib = findMainCol(['KONTRIBUSI'], 8);

    for (let r = mainHeaderIdx + 1; r < disp.length; r++) {
      const nameRaw = cellStr(disp, r, mainTsCol).trim();
      if (!nameRaw) continue;
      const upper = nameRaw.toUpperCase();
      if (upper.includes('MATRIKS') || upper === 'NAMA TS') break;

      const pick = (c: number) => (cellRaw(raw, r, c) !== '' ? cellRaw(raw, r, c) : cellStr(disp, r, c));
      const item: ResumeProspekTsRow = {
        tsRaw: nameRaw,
        tsKey: normalizeTsAlias(nameRaw),
        totalProspek: Math.round(parseIndoNum(pick(cTotProsp))),
        totalProspekDisp: cellStr(disp, r, cTotProsp) || '0',
        freqPerMinggu: Math.round(parseIndoNum(pick(cFreq)) * 100) / 100,
        freqPerMingguDisp: cellStr(disp, r, cFreq) || '0',
        rataMinatPct: toPctVal(cellRaw(raw, r, cMinat), cellStr(disp, r, cMinat)),
        rataMinatDisp: cellStr(disp, r, cMinat) || '0%',
        prospekPotensial: Math.round(parseIndoNum(pick(cPotensial))),
        prospekPotensialDisp: cellStr(disp, r, cPotensial) || '0',
        totalPopulasi: Math.round(parseIndoNum(pick(cTotPop))),
        totalPopulasiDisp: cellStr(disp, r, cTotPop) || '0',
        rataPopulasi: Math.round(parseIndoNum(pick(cAvgPop))),
        rataPopulasiDisp: cellStr(disp, r, cAvgPop) || '0',
        rataKunjungan: Math.round(parseIndoNum(pick(cKunj)) * 10) / 10,
        rataKunjunganDisp: cellStr(disp, r, cKunj) || '0',
        kontribusiPct: toPctVal(cellRaw(raw, r, cKontrib), cellStr(disp, r, cKontrib)),
        kontribusiDisp: cellStr(disp, r, cKontrib) || '0%',
      };

      if (upper.includes('TOTAL')) {
        totalRow = item;
        break;
      } else {
        tsRows.push(item);
      }
    }
  }

  let weekHeaders: string[] = [];
  const matrixRows: ResumeProspekMatrixRow[] = [];
  let matrixTotalRow: ResumeProspekMatrixRow | null = null;

  if (matrixHeaderIdx !== -1) {
    const hdrRow = disp[matrixHeaderIdx] || [];
    let endCol = hdrRow.length;
    while (endCol > matrixTsCol + 1 && !String(hdrRow[endCol - 1] || '').trim()) endCol--;
    weekHeaders = hdrRow
      .slice(matrixTsCol + 1, endCol)
      .map((h, idx) => String(h || `Mgg ${idx + 1}`).trim());

    for (let r = matrixHeaderIdx + 1; r < disp.length; r++) {
      const nameRaw = cellStr(disp, r, matrixTsCol).trim();
      if (!nameRaw) continue;
      const upper = nameRaw.toUpperCase();
      const counts: number[] = [];
      for (let c = matrixTsCol + 1; c < endCol; c++) {
        const v = cellRaw(raw, r, c) !== '' ? cellRaw(raw, r, c) : cellStr(disp, r, c);
        counts.push(Math.round(parseIndoNum(v)));
      }
      const mObj: ResumeProspekMatrixRow = {
        tsRaw: nameRaw,
        tsKey: normalizeTsAlias(nameRaw),
        counts,
        sum: counts.reduce((a, b) => a + b, 0),
      };
      if (upper.includes('TOTAL')) {
        matrixTotalRow = mObj;
        break;
      } else {
        matrixRows.push(mObj);
      }
    }
  }

  const detailItems: ResumeProspekDetailItem[] = [];
  const masterName =
    findSheetByHint(spMeta, 'MASTER PROSPEK PER TS', 'MASTER PROSPEK') ||
    findSheetByHint(spMeta, 'LAPORAN_PROSPEK');

  if (masterName) {
    const mSheet = quoteSheetName(masterName);
    const [mDisp, mRaw] = await Promise.all([
      getRangeValues(spreadsheetId, `${mSheet}!A1:V300`, 'FORMATTED_VALUE'),
      getRangeValues(spreadsheetId, `${mSheet}!A1:V300`, 'UNFORMATTED_VALUE'),
    ]);

    if (mDisp.length > 1) {
      let mHdrIdx = 0;
      for (let r = 0; r < Math.min(6, mDisp.length); r++) {
        const up = (mDisp[r] || []).map((x) => String(x || '').trim().toUpperCase());
        if (up.some((h) => h.includes('FLOK') || h.includes('PETERNAK') || h === 'NAMA TS' || h === 'TS')) {
          mHdrIdx = r;
          break;
        }
      }
      const mHdrs = (mDisp[mHdrIdx] || []).map((x) => String(x || '').trim().toUpperCase());
      const findCol = (kws: string[]) => {
        for (const kw of kws) {
          const idx = mHdrs.findIndex((h) => h === kw || h.includes(kw));
          if (idx !== -1) return idx;
        }
        return -1;
      };

      const idxTs = findCol(['NAMA TS', 'TS']);
      const idxTgl = findCol(['TANGGAL', 'TGL']);
      const idxKunj = findCol(['KUNJUNGAN']);
      const idxFlok = findCol(['NAMA FLOK', 'PETERNAK', 'FLOK', 'NAMA']);
      const idxHp = findCol(['HP', 'TELP', 'WA']);
      const idxAlamat = findCol(['ALAMAT', 'KECAMATAN', 'DESA', 'WILAYAH']);
      const idxPop = findCol(['POPULASI', 'POP']);
      const idxMitra = findCol(['KEMITRAAN', 'MITRA']);
      const idxMinat = findCol(['MINAT']);
      const idxKeluh = findCol(['KELUH', 'KETERANGAN', 'CATATAN', 'STATUS']);

      for (let r = mHdrIdx + 1; r < mDisp.length; r++) {
        const flokVal = idxFlok !== -1 ? cellStr(mDisp, r, idxFlok).trim() : '';
        const tsVal = idxTs !== -1 ? cellStr(mDisp, r, idxTs).trim() : '';
        if (!flokVal && !tsVal) continue;
        if (flokVal.toUpperCase().includes('TOTAL') || tsVal.toUpperCase().includes('TOTAL')) continue;

        const minatPctVal = idxMinat !== -1 ? toPctVal(cellRaw(mRaw, r, idxMinat), cellStr(mDisp, r, idxMinat)) : 0;
        const popRawVal = idxPop !== -1 ? (cellRaw(mRaw, r, idxPop) !== '' ? cellRaw(mRaw, r, idxPop) : cellStr(mDisp, r, idxPop)) : 0;

        detailItems.push({
          rowNumber: r + 1,
          tsRaw: tsVal,
          tsKey: normalizeTsAlias(tsVal),
          tglProspek: idxTgl !== -1 ? cellStr(mDisp, r, idxTgl) || '-' : '-',
          kunjungan: idxKunj !== -1 ? cellStr(mDisp, r, idxKunj) || '-' : '-',
          namaFlok: flokVal || '-',
          nomorHp: idxHp !== -1 ? cellStr(mDisp, r, idxHp) || '-' : '-',
          alamat: idxAlamat !== -1 ? cellStr(mDisp, r, idxAlamat) || '-' : '-',
          populasi: idxPop !== -1 ? parseIndoNum(popRawVal) : 0,
          populasiDisp: idxPop !== -1 ? cellStr(mDisp, r, idxPop) || '-' : '-',
          kemitraan: idxMitra !== -1 ? cellStr(mDisp, r, idxMitra) || '-' : '-',
          minat: idxMinat !== -1 ? cellStr(mDisp, r, idxMinat) || '-' : '-',
          minatNum: minatPctVal,
          keluhKesah: idxKeluh !== -1 ? cellStr(mDisp, r, idxKeluh) || '-' : '-',
        });
      }
    }
  }

  return { tsRows, totalRow, weekHeaders, matrixRows, matrixTotalRow, detailItems };
}

// ==========================================
// 9. PANEN & RHPP CONFIG + SAVE
// ==========================================
export async function loadPanenConfig(spreadsheetId: string, meta?: SpreadsheetMeta): Promise<PanenConfigData> {
  const spMeta = meta || (await fetchSpreadsheetMeta(spreadsheetId));
  const hasPanen = spMeta.sheets.some((s) => s.title === 'PANEN');
  const hasStd = spMeta.sheets.some((s) => s.title === 'STD');
  const hasSaved = spMeta.sheets.some((s) => s.title === 'DATA_PANEN_RHPP');

  if (!hasPanen) {
    throw new Error('Sheet "PANEN" tidak ditemukan di spreadsheet.');
  }

  const ranges = [`${quoteSheetName('PANEN')}!A2:B24`, `${quoteSheetName('PANEN')}!D2:F10`, `${quoteSheetName('PANEN')}!E13:E13`];
  if (hasStd) ranges.push(`${quoteSheetName('STD')}!A3:B150`);
  if (hasSaved) ranges.push(`${quoteSheetName('DATA_PANEN_RHPP')}!A2:Y200`);

  const results = await batchGetRangeValues(spreadsheetId, ranges, 'UNFORMATTED_VALUE');
  const bwRaw = results[0] || [];
  const feedRaw = results[1] || [];
  const docRaw = results[2] || [];
  const stdRaw = hasStd ? results[3] || [] : [];
  const savedRaw = hasSaved ? results[hasStd ? 4 : 3] || [] : [];

  const bwTiers = bwRaw
    .map((r) => ({ bwMin: parseIndoNum(r[0]), harga: parseIndoNum(r[1]) }))
    .filter((x) => x.bwMin > 0 && x.harga > 0)
    .sort((a, b) => a.bwMin - b.bwMin);

  const feeds = feedRaw
    .map((r) => ({
      nama: String(r[0] || '').trim(),
      harga: parseIndoNum(r[1]),
      jenis: String(r[2] || '').trim().toUpperCase(),
    }))
    .filter((f) => f.nama && f.harga > 0);

  const hargaDoc = parseIndoNum(docRaw[0]?.[0]) || 8800;

  const stdList = stdRaw
    .map((r) => ({ bw: parseIndoNum(r[0]), fcr: parseIndoNum(r[1]) }))
    .filter((x) => x.bw > 0 && x.fcr > 0);

  const savedFlocks: SavedPanenFlock[] = [];
  savedRaw.forEach((row, idx) => {
    const namaFlok = String(row[1] || '').trim();
    if (!namaFlok) return;
    savedFlocks.push({
      rowNumber: idx + 2,
      namaFlok,
      populasi: Number(row[2]) || 0,
      deplesi: Number(row[3]) || 0,
      pakanTerkirim: Number(row[5]) || 0,
      pakanTerpakai: Number(row[6]) || 0,
      rincianPakan: String(row[8] || ''),
      totalOvk: Number(row[9]) || 0,
      rincianDo: String(row[22] || ''),
      catatanWa: String(row[23] || ''),
      rincianStok: String(row[24] || ''),
    });
  });

  return { bwTiers, feeds, hargaDoc, stdList, savedFlocks };
}

export async function savePanenToSheet(
  spreadsheetId: string,
  payload: Record<string, unknown>
): Promise<PanenConfigData> {
  const headers = [
    'Waktu Input', 'Nama Flok', 'Populasi (Ekor)', 'Deplesi (Ekor)', 'DH (%)',
    'Pakan Terkirim (Zak)', 'Pakan Terpakai (Zak)', 'Sisa Pakan (Zak)', 'Rincian Pakan',
    'Total OVK (Rp)', 'Umur Rataan (Hari)', 'Total Ekoran Panen', 'Total Tonase (Kg)',
    'BW Rataan (Kg)', 'FCR Aktual', 'FCR STD', 'Diff FCR', 'IP',
    'Total Beli DOC (Rp)', 'Total Beli Pakan (Rp)', 'Total Jual Daging (Rp)',
    'RHPP / Penghasilan Plasma (Rp)', 'Rincian DO Panen', 'Catatan / Nb', 'Rincian Est. Stok',
  ];

  const meta = await ensureSheetExists(spreadsheetId, 'DATA_PANEN_RHPP', headers);
  const sheet = quoteSheetName('DATA_PANEN_RHPP');

  const rowValues = [
    new Date().toLocaleString('id-ID'),
    payload.namaFlok || '',
    payload.populasi || 0,
    payload.deplesi || 0,
    payload.dhPct || 0,
    payload.pakanTerkirim || 0,
    payload.pakanTerpakai || 0,
    payload.sisaPakan || 0,
    payload.rincianPakan || '',
    payload.totalOvk || 0,
    payload.umurRataan || 0,
    payload.totalEkoran || 0,
    payload.totalTonase || 0,
    payload.bwRataan || 0,
    payload.fcrAktual || 0,
    payload.fcrStd || 0,
    payload.diffFcr || 0,
    payload.ip || 0,
    payload.totalBeliDoc || 0,
    payload.totalBeliPakan || 0,
    payload.totalJualDaging || 0,
    payload.rhpp || 0,
    payload.rincianDo || '',
    payload.catatanWa || '',
    payload.rincianStok || '',
  ];

  const targetRow = Number(payload.rowNumber);
  if (targetRow >= 2) {
    await updateRangeValues(spreadsheetId, `${sheet}!A${targetRow}:Y${targetRow}`, [rowValues], 'USER_ENTERED');
  } else {
    await appendRangeValues(spreadsheetId, `${sheet}!A:Y`, [rowValues], 'USER_ENTERED');
  }

  return loadPanenConfig(spreadsheetId, meta);
}

// ==========================================
// 10. SIMPAN LAPORAN PROSPEK KSM
// ==========================================
export async function saveProspekToSheet(
  spreadsheetId: string,
  data: Record<string, string>
): Promise<void> {
  const headers = [
    'Waktu Input', 'Tanggal Prospek', 'Jumlah Kunjungan', 'Nama Flok / Peternak',
    'Profesi', 'Nomor HP', 'Alamat', 'Zona', 'Populasi', 'Jml Kandang',
    'Status Kandang', 'Ukuran Kandang', 'Umur Ayam (Hari)', 'Kemitraan',
    'Lama Gabung', 'Record IP', 'Record RHPP', 'Info Pelanggan',
    'Minat Gabung', 'Keluh Kesah', 'Informasi Tambahan',
  ];
  await ensureSheetExists(spreadsheetId, 'LAPORAN_PROSPEK', headers);
  const sheet = quoteSheetName('LAPORAN_PROSPEK');
  await appendRangeValues(
    spreadsheetId,
    `${sheet}!A:U`,
    [[
      new Date().toLocaleString('id-ID'),
      data.tglProspek || '',
      data.jmlKunjungan || '',
      data.namaFlok || '',
      data.profesi || '',
      data.nomorHp ? `'${data.nomorHp}` : '',
      data.alamat || '',
      data.zona || '',
      data.populasi || '',
      data.jumlahKandang || '',
      data.statusKandang || '',
      data.ukuranKandang || '',
      data.umurAyam || '',
      data.kemitraan || '',
      data.lamaGabung || '',
      data.recordIp || '',
      data.recordRhpp || '',
      data.infoPelanggan || '',
      data.minatGabung || '',
      data.keluhKesah || '',
      data.infoTambahan || '',
    ]],
    'USER_ENTERED'
  );
}

// ==========================================
// 11. WEEKLY PLAN (PLAN_HARIAN_MINGGUAN)
// ==========================================
export async function loadWeeklyPlanConfig(
  spreadsheetId: string,
  meta?: SpreadsheetMeta
): Promise<WeeklyPlanConfig> {
  const spMeta = meta || (await fetchSpreadsheetMeta(spreadsheetId));
  const ranges: string[] = [];
  const hasPerf = spMeta.sheets.some((s) => s.title === 'PERF 26');
  const hasWeekly = spMeta.sheets.some((s) => s.title === 'PLAN_HARIAN_MINGGUAN');

  if (hasPerf) ranges.push(`${quoteSheetName('PERF 26')}!C4:C102`);
  if (hasWeekly) ranges.push(`${quoteSheetName('PLAN_HARIAN_MINGGUAN')}!A2:A500`);

  if (!ranges.length) return { flokSuggestions: [], savedWeeks: [] };
  const res = await batchGetRangeValues(spreadsheetId, ranges, 'FORMATTED_VALUE');
  let cursor = 0;

  const flokSet = new Set<string>();
  if (hasPerf) {
    (res[cursor++] || []).forEach((r) => {
      const n = String(r[0] || '').trim();
      if (n && !['TOTAL', 'FLOK', 'PLASMA', 'NAMA FLOK'].includes(n.toUpperCase())) flokSet.add(n);
    });
  }

  const weekSet = new Set<string>();
  if (hasWeekly) {
    (res[cursor++] || []).forEach((r) => {
      const w = String(r[0] || '').trim().replace(/^'/, '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(w)) weekSet.add(w);
    });
  }

  return {
    flokSuggestions: Array.from(flokSet).sort(),
    savedWeeks: Array.from(weekSet).sort().reverse(),
  };
}

export async function loadWeeklyPlanData(
  spreadsheetId: string,
  weekStartIso: string,
  meta?: SpreadsheetMeta
): Promise<WeeklyPlanMap> {
  const spMeta = meta || (await fetchSpreadsheetMeta(spreadsheetId));
  if (!spMeta.sheets.some((s) => s.title === 'PLAN_HARIAN_MINGGUAN')) return {};

  const disp = await getRangeValues(
    spreadsheetId,
    `${quoteSheetName('PLAN_HARIAN_MINGGUAN')}!A2:G600`,
    'FORMATTED_VALUE'
  );

  const planMap: WeeklyPlanMap = {};
  for (let i = 0; i < disp.length; i++) {
    const rowWeek = cellStr(disp, i, 0).trim().replace(/^'/, '');
    if (rowWeek !== weekStartIso) continue;
    const rowTgl = cellStr(disp, i, 2).trim().replace(/^'/, '');
    const nama = cellStr(disp, i, 4).trim();
    const jsonStr = cellStr(disp, i, 6).trim();
    if (!rowTgl || !nama) continue;

    let items: WeeklyPlanBlock[] = [];
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      const fallback = cellStr(disp, i, 5).trim();
      if (fallback) items = [{ tujuan: fallback, kegiatan: [] }];
    }
    if (!planMap[rowTgl]) planMap[rowTgl] = {};
    planMap[rowTgl][nama] = items;
  }

  return planMap;
}

export async function saveWeeklyPlanToSheet(
  spreadsheetId: string,
  weekStartIso: string,
  entries: Array<{
    hari: string;
    tanggal: string;
    role: string;
    nama: string;
    ringkasan: string;
    items: WeeklyPlanBlock[];
  }>
): Promise<string[]> {
  const headers = ['Minggu Mulai', 'Hari', 'Tanggal', 'Role', 'Nama', 'Ringkasan Plan', 'Detail JSON', 'Waktu Update'];
  const meta = await ensureSheetExists(spreadsheetId, 'PLAN_HARIAN_MINGGUAN', headers);
  const sheet = quoteSheetName('PLAN_HARIAN_MINGGUAN');

  const existing = await getRangeValues(spreadsheetId, `${sheet}!A2:H800`, 'FORMATTED_VALUE');
  const keptRows = existing.filter((row) => String(row[0] || '').trim().replace(/^'/, '') !== weekStartIso);

  const now = new Date().toLocaleString('id-ID');
  const newRows = entries.map((ent) => [
    `'${weekStartIso}`,
    ent.hari,
    `'${ent.tanggal}`,
    ent.role,
    ent.nama,
    ent.ringkasan,
    JSON.stringify(ent.items || []),
    now,
  ]);

  const finalRows = [...keptRows, ...newRows];
  await clearRangeValues(spreadsheetId, `${sheet}!A2:H800`);
  if (finalRows.length > 0) {
    await updateRangeValues(spreadsheetId, `${sheet}!A2:H${finalRows.length + 1}`, finalRows, 'USER_ENTERED');
  }

  const cfg = await loadWeeklyPlanConfig(spreadsheetId, meta);
  return cfg.savedWeeks;
}

// ==========================================
// 12. TS PROFILING 360 BUNDLE
// ==========================================
export async function loadTsProfileBundle(
  spreadsheetId: string,
  meta?: SpreadsheetMeta
): Promise<TsProfileBundle> {
  const spMeta = meta || (await fetchSpreadsheetMeta(spreadsheetId));
  const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };

  const [perf, planCi, ampuan, poac, resumeProspek] = await Promise.all([
    safe(() => loadPerfData(spreadsheetId), { headers: [], rows: [] }),
    safe(() => loadPlanCiData(spreadsheetId), { weeks: [], ipColIndex: 9 }),
    safe(() => loadAmpuanData(spreadsheetId), {
      rangeLabel: 'AV36:BG129',
      tsSections: [],
      items: [],
      summary: {
        totalPopulasi: 0,
        totalData: 0,
        flokAktifPop: 0,
        bidikanCount: 0,
        totalTs: 0,
        gradeCounts: {},
        gradePopTotals: {},
      },
    }),
    safe(() => loadPoacData(spreadsheetId), { headers: [], rows: [] }),
    safe(() => loadResumeProspekData(spreadsheetId, spMeta), {
      tsRows: [],
      totalRow: null,
      weekHeaders: [],
      matrixRows: [],
      matrixTotalRow: null,
      detailItems: [],
    }),
  ]);

  const tsSet = new Set<string>([...TS_CANONICAL_ORDER]);
  const tsFullNames: Record<string, string> = { ...TS_FULLNAME_DEFAULTS };

  const registerRaw = (rawVal: string) => {
    const clean = rawVal.trim().toUpperCase();
    if (!clean) return;
    const key = normalizeTsAlias(clean);
    if (key) {
      tsSet.add(key);
      if (clean !== key && clean.length > (tsFullNames[key] || '').length) {
        tsFullNames[key] = clean;
      }
    }
  };

  ampuan.tsSections.forEach((s) => registerRaw(s.ts));
  perf.rows.forEach((r) => registerRaw(r.tsRaw || r.ts));
  planCi.weeks.forEach((w) => w.items.forEach((it) => registerRaw(it.ts)));

  const tsList = Array.from(tsSet).sort((a, b) => {
    const ia = (TS_CANONICAL_ORDER as readonly string[]).indexOf(a);
    const ib = (TS_CANONICAL_ORDER as readonly string[]).indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  return { tsList, tsFullNames, perf, planCi, ampuan, poac, resumeProspek };
}
