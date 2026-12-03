// Email Admin penerima notifikasi permintaan akses
const ADMIN_EMAIL = 'cyborgsandy@gmail.com';

// Daftar akun Google yang diizinkan (gunakan huruf kecil semua)
const ALLOWED_EMAILS = [
  'cyborgsandy@gmail.com',
  'muhtadinemail2@gmail.com',
  'sholikulhuda120@gmail.com',
  'sandyekaku@gmail.com'
];

// ==========================================
// HELPER NORMALISASI INISIAL & NAMA LENGKAP TS
// ==========================================
const TS_CANONICAL_ORDER = ['BRAM', 'BAYU', 'YOYOK', 'HUDA', 'FAATIH', 'HAKIM'];
const TS_FULLNAME_DEFAULTS = {
  BRAM: 'BRAMANTHAYOGA WIDIGDAYANA',
  BAYU: 'BAYU TRI NUGROHO',
  YOYOK: 'YOYOK FEBRIHANSAH',
  HUDA: 'SHOLIKUL HUDA',
  FAATIH: "ACHMAD FAATIH 'ATHOILLAH",
  HAKIM: 'HAKIM SURYA RAHARJA'
};

function normalizeTsAlias_(raw) {
  let u = String(raw || '').trim().toUpperCase();
  if (!u) return '';
  u = u.replace(/^TS[\s.:-]+/, '').trim();
  if (!u) return '';

  if (u.indexOf('BRAM') !== -1) return 'BRAM';
  if (u.indexOf('BAYU') !== -1) return 'BAYU';
  if (u.indexOf('YOYOK') !== -1) return 'YOYOK';
  if (u.indexOf('HUDA') !== -1) return 'HUDA';
  if (u.indexOf('FAATIH') !== -1 || u.indexOf('FATIH') !== -1) return 'FAATIH';
  if (u.indexOf('HAKIM') !== -1) return 'HAKIM';
  return u;
}

const ALLOWED_SHEETS = [
  'DASHBOARD MAPPING PER KECAMATAN',
  'PERF 26',
  'HITUNG EST PERFORM',
  'PLAN CI DES 26',
  'AMPUAN',
  'MAPPING',
  'POAC',
  'RESUME PROSPEK PER TS'
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Input Prospek KSM & Monitoring MGT')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function testIzinEmail() {
  MailApp.sendEmail(ADMIN_EMAIL, 'Tes Izin Email INTEGRASI MGT', 'Izin pengiriman email sudah aktif.');
}

function isEmailAllowed(email) {
  if (!email) return false;
  const target = email.trim().toLowerCase();
  if (ALLOWED_EMAILS.map(e => e.trim().toLowerCase()).includes(target)) return true;

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const reqSheet = ss.getSheetByName('REQUEST_AKSES');
    if (reqSheet && reqSheet.getLastRow() > 1) {
      const data = reqSheet.getRange(2, 2, reqSheet.getLastRow() - 1, 4).getDisplayValues();
      for (let i = 0; i < data.length; i++) {
        if ((data[i][0] || '').trim().toLowerCase() === target &&
            (data[i][3] || '').trim().toUpperCase() === 'DISETUJUI') {
          return true;
        }
      }
    }
  } catch (e) {}
  return false;
}

function assertAuthorized() {
  const email = Session.getActiveUser().getEmail() || '';
  if (!isEmailAllowed(email)) {
    throw new Error('Akses ditolak! Akun Google (' + (email || 'tidak terdeteksi') + ') tidak terdaftar.');
  }
}

function getAuthConfig() {
  let email = '';
  let webAppUrl = '';
  try { email = Session.getActiveUser().getEmail() || ''; } catch (e) {}
  try { webAppUrl = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  return { email: email, webAppUrl: webAppUrl, isAuthorized: isEmailAllowed(email) };
}

function requestAccess(inputEmail, nama, keterangan) {
  try {
    let sessionEmail = '';
    try { sessionEmail = Session.getActiveUser().getEmail() || ''; } catch (e) {}

    const emailPemohon = (sessionEmail || inputEmail || '').trim().toLowerCase();
    const namaPemohon = (nama || '').trim();
    const alasan = (keterangan || '-').trim();

    if (!emailPemohon || !emailPemohon.includes('@')) {
      return { status: 'error', adminEmail: ADMIN_EMAIL, message: 'Masukkan alamat email Google yang valid.' };
    }
    if (!namaPemohon) {
      return { status: 'error', adminEmail: ADMIN_EMAIL, message: 'Nama lengkap wajib diisi.' };
    }

    let savedToSheet = false;
    let sentEmail = false;
    let mailError = '';

    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let sheet = ss.getSheetByName('REQUEST_AKSES');
      if (!sheet) {
        sheet = ss.insertSheet('REQUEST_AKSES');
        sheet.appendRow(['Waktu Request', 'Email Google', 'Nama Pemohon', 'Keterangan', 'Status']);
        sheet.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#E2E8F0');
        sheet.setFrozenRows(1);
      }

      if (sheet.getLastRow() > 1) {
        const existing = sheet.getRange(2, 2, sheet.getLastRow() - 1, 4).getDisplayValues();
        const isPending = existing.some(r =>
          (r[0] || '').trim().toLowerCase() === emailPemohon &&
          (r[3] || '').trim().toUpperCase() === 'MENUNGGU'
        );
        if (isPending) {
          return { status: 'success', sentEmail: true, message: 'Permintaan untuk ' + emailPemohon + ' sudah tercatat dan sedang menunggu persetujuan Admin.' };
        }
      }

      sheet.appendRow([new Date(), emailPemohon, namaPemohon, alasan, 'Menunggu']);
      savedToSheet = true;
    } catch (sheetErr) {}

    try {
      if (ADMIN_EMAIL) {
        MailApp.sendEmail({
          to: ADMIN_EMAIL,
          replyTo: emailPemohon,
          subject: '[INTEGRASI MGT] Permintaan Akses Web App - ' + namaPemohon,
          body: 'Halo Admin,\n\nNama: ' + namaPemohon + '\nEmail Google: ' + emailPemohon + '\nKeterangan: ' + alasan + '\nWaktu: ' + new Date().toLocaleString('id-ID')
        });
        sentEmail = true;
      }
    } catch (mailErr) {
      mailError = mailErr.message || String(mailErr);
    }

    if (sentEmail) {
      return { status: 'success', sentEmail: true, message: 'Permintaan akses untuk ' + emailPemohon + ' berhasil dikirim ke email Admin!' };
    }
    return {
      status: savedToSheet ? 'partial' : 'error',
      sentEmail: false,
      adminEmail: ADMIN_EMAIL,
      message: 'Email otomatis gagal terkirim (' + (mailError || 'Izin email belum aktif') + '). Silakan klik tombol Kirim Manual via Email.'
    };
  } catch (error) {
    return { status: 'error', sentEmail: false, adminEmail: ADMIN_EMAIL, message: error.toString() };
  }
}

function getSheetList() {
  assertAuthorized();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ALLOWED_SHEETS.map(name => ({
    name: name,
    exists: !!ss.getSheetByName(name)
  }));
}

// ==========================================
// 1. DASHBOARD MAPPING PER KECAMATAN
// ==========================================
function getDashboardData() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('DASHBOARD MAPPING PER KECAMATAN');
    if (!sheet) return { status: 'error', message: 'Sheet DASHBOARD MAPPING PER KECAMATAN tidak ditemukan.' };

    const lastRow = Math.max(sheet.getLastRow(), 55);
    const values = sheet.getRange(1, 1, lastRow, 22).getDisplayValues();

    const kpis = {
      totalPopulasi: values[5]?.[1] || '0',
      totalPlasma: values[5]?.[4] || '0',
      kecamatanAktif: values[5]?.[7] || '0'
    };

    const topWilayah = [];
    for (let r = 10; r <= 14; r++) {
      if (values[r]?.[2]) topWilayah.push({ rank: values[r][1], nama: values[r][2], populasi: values[r][3], plasma: values[r][4] });
    }

    const topKemitraan = [];
    for (let r = 18; r <= 22; r++) {
      if (values[r]?.[2]) topKemitraan.push({ rank: values[r][1], nama: values[r][2], populasi: values[r][3], plasma: values[r][4] });
    }

    const rekapKecamatan = [];
    for (let r = 3; r <= 24; r++) {
      if (values[r]?.[13]) rekapKecamatan.push({ nama: values[r][13], populasi: values[r][14], plasma: values[r][15] });
    }

    const rekapKemitraan = [];
    for (let r = 3; r < values.length; r++) {
      if (values[r]?.[19]) rekapKemitraan.push({ nama: values[r][19], populasi: values[r][20], plasma: values[r][21] });
    }

    const daftarKemitraan = [];
    for (let r = 3; r <= 22; r++) {
      if (values[r]?.[17]) daftarKemitraan.push(values[r][17]);
    }

    const filterState = {
      kecamatan: values[29]?.[2] || '1. PARANG',
      kemitraan: values[29]?.[3] || 'SEMUA',
      ringkasanPlasma: values[29]?.[4] || '',
      ringkasanPopulasi: values[29]?.[6] || ''
    };

    const daftarPlasma = [];
    for (let r = 33; r < values.length; r++) {
      if (values[r]?.[2]) {
        daftarPlasma.push({
          no: values[r][1], nama: values[r][2], populasi: values[r][3], telp: values[r][4],
          kemitraan: values[r][5], kabupaten: values[r][6], kecamatan: values[r][7], desa: values[r][8]
        });
      }
    }

    return { status: 'success', kpis: kpis, topWilayah: topWilayah, topKemitraan: topKemitraan, rekapKecamatan: rekapKecamatan, rekapKemitraan: rekapKemitraan, daftarKemitraan: daftarKemitraan, filterState: filterState, daftarPlasma: daftarPlasma };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function updateDashboardFilter(kecamatan, kemitraan) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('DASHBOARD MAPPING PER KECAMATAN');
    if (!sheet) return { status: 'error', message: 'Sheet tidak ditemukan.' };
    if (kecamatan) sheet.getRange('C30').setValue(kecamatan);
    if (kemitraan) sheet.getRange('D30').setValue(kemitraan);
    SpreadsheetApp.flush();
    return getDashboardData();
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 2. PLAN CI DES 26 (POINT IP + EDITABLE)
// ==========================================
function getPlanCIData() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('PLAN CI DES 26');
    if (!sheet) return { status: 'error', message: 'Sheet PLAN CI DES 26 tidak ditemukan.' };

    const lastRow = sheet.getLastRow();
    const lastCol = Math.max(sheet.getLastColumn(), 23);
    if (lastRow < 1) return { status: 'success', weeks: [], ipColIndex: 9 };

    const range = sheet.getRange(1, 1, lastRow, lastCol);
    const values = range.getDisplayValues();
    const formulas = range.getFormulas();

    // Auto-deteksi kolom Point IP dari baris header
    let ipCol = -1;
    const scanHeaderLimit = Math.min(lastRow, 15);
    for (let r = 0; r < scanHeaderLimit; r++) {
      for (let c = 0; c < lastCol; c++) {
        const h = (values[r][c] || '').trim().toUpperCase();
        if (!h) continue;
        if (h === 'IP' || h === 'POINT IP' || h === 'POIN IP' || h === 'EST IP' || h === 'IP STD' || h === 'RECORD IP') {
          ipCol = c;
          break;
        }
      }
      if (ipCol !== -1) break;
    }
    if (ipCol === -1) {
      for (let r = 0; r < scanHeaderLimit; r++) {
        for (let c = 0; c < lastCol; c++) {
          const h = (values[r][c] || '').trim().toUpperCase();
          if (/\bIP\b/.test(h) && !h.includes('SLIP') && !h.includes('SHIP')) {
            ipCol = c;
            break;
          }
        }
        if (ipCol !== -1) break;
      }
    }
    // Fallback deteksi otomatis kolom kosong/unused yang berisi nilai IP (150-600)
    if (ipCol === -1) {
      const candidateCols = [9, 14, 17, 18, 19, 22];
      for (let ci = 0; ci < candidateCols.length; ci++) {
        const col = candidateCols[ci];
        if (col >= lastCol) continue;
        let ipLikeCount = 0;
        for (let r = 2; r < lastRow; r++) {
          const fl = (values[r][10] || '').trim();
          const v = parseFloat(String(values[r][col] || '').replace(/\./g, '').replace(',', '.'));
          if (fl && !isNaN(v) && v >= 150 && v <= 600) ipLikeCount++;
        }
        if (ipLikeCount >= 2) {
          ipCol = col;
          break;
        }
      }
    }
    // Default ke kolom J (index 9, tepat di sebelah GRADE) jika belum ada header IP
    if (ipCol === -1) ipCol = 9;

    const weeks = [];
    let currentWeek = null;

    for (let r = 0; r < values.length; r++) {
      const row = values[r];
      const fRow = formulas[r];
      const colH = (row[7] || '').trim();

      if (colH.toUpperCase().startsWith('MINGGU')) {
        currentWeek = { title: colH, kodeMinggu: (row[5] || '').trim(), fluktuasi: '', totalBox: '0', items: [] };
        weeks.push(currentWeek);
        continue;
      }
      if (!currentWeek) continue;
      if (colH.toUpperCase() === 'TOTAL') {
        currentWeek.totalBox = (row[11] || '0').trim();
        currentWeek = null;
        continue;
      }
      if ((row[5] || '').includes('%') && !currentWeek.fluktuasi) currentWeek.fluktuasi = row[5].trim();

      const flok = (row[10] || '').trim();
      const ipDisp = (row[ipCol] || '').replace('#REF!', '-').replace('#N/A', '-').trim();
      if (colH || flok) {
        currentWeek.items.push({
          rowNumber: r + 1,
          siklus: (row[6] || '').trim(),
          tglRencana: colH,
          grade: (row[8] || '').trim(),
          ip: ipDisp,
          flok: flok,
          box: (row[11] || '').trim(),
          doc: (row[12] || '').trim(),
          feed: (row[13] || '').trim(),
          ts: (row[15] || '').trim(),
          tsKey: normalizeTsAlias_(row[15]),
          density: (row[16] || '').trim(),
          kelistrikan: (row[20] || '').replace('#REF!', '-').trim(),
          perkandangan: (row[21] || '').replace('#REF!', '-').trim(),
          hasFormula: {
            siklus: Boolean(fRow[6]),
            tglRencana: Boolean(fRow[7]),
            grade: Boolean(fRow[8]),
            ip: Boolean(fRow[ipCol]),
            flok: Boolean(fRow[10]),
            box: Boolean(fRow[11]),
            doc: Boolean(fRow[12]),
            feed: Boolean(fRow[13]),
            ts: Boolean(fRow[15]),
            density: Boolean(fRow[16]),
            kelistrikan: Boolean(fRow[20]),
            perkandangan: Boolean(fRow[21])
          }
        });
      }
    }
    return { status: 'success', weeks: weeks, ipColIndex: ipCol };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function updatePlanCIRow(payload) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('PLAN CI DES 26');
    if (!sheet) return { status: 'error', message: 'Sheet PLAN CI DES 26 tidak ditemukan.' };

    const rowNum = Number(payload && payload.rowNumber);
    if (!rowNum || rowNum < 2) return { status: 'error', message: 'Nomor baris Plan CI tidak valid.' };

    const ipColOneBased = (payload.ipColIndex !== undefined && payload.ipColIndex !== null && Number(payload.ipColIndex) >= 0)
      ? Number(payload.ipColIndex) + 1
      : 10;

    const colMap = {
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
      perkandangan: 22
    };

    const changes = (payload && payload.changes) ? payload.changes : {};
    const keys = Object.keys(changes);
    if (keys.length === 0) {
      const sameData = getPlanCIData();
      sameData.message = 'Tidak ada perubahan yang disimpan.';
      return sameData;
    }

    keys.forEach(key => {
      const col = colMap[key];
      if (!col) return;
      let val = changes[key];
      if (val === null || val === undefined) val = '';
      const strVal = String(val).trim();

      if ((key === 'box' || key === 'ip' || key === 'siklus' || key === 'density') && strVal !== '') {
        const cleanNum = Number(strVal.replace(',', '.'));
        if (!isNaN(cleanNum)) {
          sheet.getRange(rowNum, col).setValue(cleanNum);
          return;
        }
      }
      if (key === 'tglRencana' && /^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
        const p = strVal.split('-');
        sheet.getRange(rowNum, col).setValue(new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
        return;
      }
      sheet.getRange(rowNum, col).setValue(strVal);
    });

    SpreadsheetApp.flush();
    const refreshed = getPlanCIData();
    refreshed.message = 'Data Plan CI baris ' + rowNum + ' berhasil diperbarui!';
    return refreshed;
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 2B. AMPUAN (KOLOM AV-BG, BARIS 36-129 — GRID 3 BLOK TS x 4 KOLOM)
// ==========================================
function getAmpuanData() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('AMPUAN');
    if (!sheet) return { status: 'error', message: 'Sheet AMPUAN tidak ditemukan.' };

    const startRow = 36;
    const endRow = 129;
    const startCol = 48; // Kolom AV (1-based: 48)
    const numCols = 12;  // AV (48) s.d. BG (59) -> 3 blok TS x 4 kolom (NO, NAMA FLOK, POPULASI, GRADE)
    const numRows = endRow - startRow + 1;

    const range = sheet.getRange(startRow, startCol, numRows, numCols);
    const dispValues = range.getDisplayValues();
    const rawValues = range.getValues();
    const formulas = range.getFormulas();

    const tsSections = [];
    const allItems = [];
    const globalGradeCounts = {};
    const gradePopTotals = {};

    // Pindai 3 blok horizontal: b=0 (AV..AY), b=1 (AZ..BC), b=2 (BD..BG)
    for (let b = 0; b < 3; b++) {
      const col0 = b * 4;
      let curSection = null;

      for (let r = 0; r < numRows; r++) {
        const c0 = String(dispValues[r][col0] || '').trim();
        const c1 = String(dispValues[r][col0 + 1] || '').trim();
        const c2 = String(dispValues[r][col0 + 2] || '').trim();
        const c3 = String(dispValues[r][col0 + 3] || '').trim();
        const rawPop = rawValues[r][col0 + 2];

        // Deteksi baris subheader: NO | NAMA FLOK | POPULASI | GRADE
        if (c0.toUpperCase() === 'NO' && c1.toUpperCase().includes('FLOK')) {
          let tsName = '';
          for (let back = 1; back <= 2; back++) {
            if (r - back >= 0) {
              const cand = [
                dispValues[r - back][col0],
                dispValues[r - back][col0 + 1],
                dispValues[r - back][col0 + 2],
                dispValues[r - back][col0 + 3]
              ].map(x => String(x || '').trim()).filter(Boolean).join(' ');
              if (cand && !cand.toUpperCase().includes('FLOK') && !/^\d+$/.test(cand)) {
                tsName = cand;
                break;
              }
            }
          }
          const resolvedTsName = tsName || ('TS ' + (b + 1));
          curSection = {
            ts: resolvedTsName,
            tsKey: normalizeTsAlias_(resolvedTsName),
            blockIndex: b,
            headerRow: startRow + r,
            items: [],
            sheetTotalPop: 0,
            calcTotalPop: 0,
            gradeCounts: {}
          };
          tsSections.push(curSection);
          continue;
        }

        if (!curSection) continue;

        // Deteksi baris TOTAL hijau di bawah tiap blok TS (NO kosong, NAMA FLOK kosong, GRADE kosong, POPULASI berisi total)
        if (c0 === '' && c1 === '' && c3 === '' && c2 !== '') {
          const totNum = (typeof rawPop === 'number' && !isNaN(rawPop))
            ? rawPop
            : (Number(c2.replace(/\./g, '').replace(',', '.')) || 0);
          curSection.sheetTotalPop = totNum;
          curSection = null;
          continue;
        }

        // Baris kosong di antara blok
        if (c0 === '' && c1 === '' && c2 === '' && c3 === '') {
          continue;
        }

        // PENTING: Jika NAMA FLOK kosong (misal nomor 8..14 yang masih kosong), JANGAN dihitung flok maupun gradenya!
        if (c1 === '') {
          continue;
        }

        let popNum = 0;
        let hasPop = false;
        if (typeof rawPop === 'number' && !isNaN(rawPop)) {
          popNum = rawPop;
          hasPop = true;
        } else if (c2 !== '') {
          const parsed = Number(c2.replace(/\./g, '').replace(',', '.'));
          if (!isNaN(parsed)) {
            popNum = parsed;
            hasPop = true;
          }
        }

        // Kolom GRADE kosong ("") TIDAK dihitung gradenya!
        const gradeClean = c3.toUpperCase();
        if (gradeClean !== '') {
          curSection.gradeCounts[gradeClean] = (curSection.gradeCounts[gradeClean] || 0) + 1;
          globalGradeCounts[gradeClean] = (globalGradeCounts[gradeClean] || 0) + 1;
          gradePopTotals[gradeClean] = (gradePopTotals[gradeClean] || 0) + popNum;
        }

        curSection.calcTotalPop += popNum;

        const item = {
          rowNumber: startRow + r,
          blockIndex: b,
          no: c0,
          ts: curSection.ts,
          tsKey: curSection.tsKey,
          namaFlok: c1,
          populasi: popNum,
          populasiDisp: c2,
          hasPop: hasPop,
          grade: gradeClean,
          hasFormula: {
            namaFlok: Boolean(formulas[r][col0 + 1]),
            populasi: Boolean(formulas[r][col0 + 2]),
            grade: Boolean(formulas[r][col0 + 3])
          }
        };
        curSection.items.push(item);
        allItems.push(item);
      }
    }

    // Urutkan blok TS sesuai urutan tampilan di sheet (atas ke bawah, kiri ke kanan)
    tsSections.sort((a, b) => (a.headerRow - b.headerRow) || (a.blockIndex - b.blockIndex));

    const tsOrderMap = {};
    tsSections.forEach((sec, idx) => { tsOrderMap[sec.ts] = idx; });
    allItems.sort((a, b) => {
      const ta = tsOrderMap[a.ts] !== undefined ? tsOrderMap[a.ts] : 99;
      const tb = tsOrderMap[b.ts] !== undefined ? tsOrderMap[b.ts] : 99;
      if (ta !== tb) return ta - tb;
      return (Number(a.no) || 0) - (Number(b.no) || 0);
    });

    const totalPopulasi = allItems.reduce((acc, it) => acc + (it.populasi || 0), 0);
    const flokAktifPop = allItems.filter(it => it.hasPop && it.populasi > 0).length;
    const bidikanCount = allItems.filter(it => it.grade === 'BIDIKAN').length;

    return {
      status: 'success',
      sheetName: 'AMPUAN',
      rangeLabel: 'AV36:BG129',
      tsSections: tsSections,
      items: allItems,
      summary: {
        totalPopulasi: totalPopulasi,
        totalData: allItems.length,
        flokAktifPop: flokAktifPop,
        bidikanCount: bidikanCount,
        totalTs: tsSections.length,
        gradeCounts: globalGradeCounts,
        gradePopTotals: gradePopTotals
      }
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function updateAmpuanFlokRow(payload) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('AMPUAN');
    if (!sheet) return { status: 'error', message: 'Sheet AMPUAN tidak ditemukan.' };

    const rowNum = Number(payload && payload.rowNumber);
    const blockIdx = Number(payload && payload.blockIndex);
    if (!rowNum || rowNum < 36 || rowNum > 129 || isNaN(blockIdx) || blockIdx < 0 || blockIdx > 2) {
      return { status: 'error', message: 'Koordinat baris/blok AMPUAN tidak valid.' };
    }

    const baseCol = 48 + (blockIdx * 4); // AV=48, AZ=52, BD=56
    const changes = (payload && payload.changes) ? payload.changes : {};

    if (changes.namaFlok !== undefined) {
      sheet.getRange(rowNum, baseCol + 1).setValue(String(changes.namaFlok || '').trim());
    }
    if (changes.populasi !== undefined) {
      const pStr = String(changes.populasi || '').trim();
      if (pStr === '') {
        sheet.getRange(rowNum, baseCol + 2).clearContent();
      } else {
        const pNum = Number(pStr.replace(/\./g, '').replace(',', '.'));
        sheet.getRange(rowNum, baseCol + 2).setValue(!isNaN(pNum) ? pNum : pStr);
      }
    }
    if (changes.grade !== undefined) {
      sheet.getRange(rowNum, baseCol + 3).setValue(String(changes.grade || '').trim().toUpperCase());
    }

    SpreadsheetApp.flush();
    const refreshed = getAmpuanData();
    refreshed.message = 'Data Ampuan baris #' + rowNum + ' berhasil diperbarui!';
    return refreshed;
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 3. DATA TABEL (PERF 26, HITUNG EST PERFORM, MAPPING, POAC)
// ==========================================
function parseMonthInfo_(rawDate, dispDate, tz) {
  const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const monthMap = {
    jan: 0, januari: 0, january: 0,
    feb: 1, februari: 1, february: 1,
    mar: 2, maret: 2, march: 2,
    apr: 3, april: 3,
    mei: 4, may: 4,
    jun: 5, juni: 5, june: 5,
    jul: 6, juli: 6, july: 6,
    agu: 7, ags: 7, aug: 7, agustus: 7, august: 7,
    sep: 8, sept: 8, september: 8,
    okt: 9, oct: 9, oktober: 9, october: 9,
    nov: 10, november: 10,
    des: 11, dec: 11, desember: 11, december: 11
  };

  if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
    return {
      key: Utilities.formatDate(rawDate, tz, 'yyyy-MM'),
      label: monthNames[rawDate.getMonth()] + ' ' + rawDate.getFullYear()
    };
  }

  const s = String(dispDate || '').trim();
  if (!s) return { key: '', label: '' };

  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) {
    const idx = Number(m[2]) - 1;
    if (idx >= 0 && idx < 12) return { key: m[1] + '-' + String(idx + 1).padStart(2, '0'), label: monthNames[idx] + ' ' + m[1] };
  }

  m = s.match(/^\d{1,2}[-\/\s]+([A-Za-z]+)[-\/\s]+(\d{2,4})/);
  if (m) {
    const idx = monthMap[m[1].toLowerCase()];
    const yr = m[2].length === 2 ? '20' + m[2] : m[2];
    if (idx !== undefined) return { key: yr + '-' + String(idx + 1).padStart(2, '0'), label: monthNames[idx] + ' ' + yr };
  }

  m = s.match(/^\d{1,2}[-\/](\d{1,2})[-\/](\d{2,4})/);
  if (m) {
    const idx = Number(m[1]) - 1;
    const yr = m[2].length === 2 ? '20' + m[2] : m[2];
    if (idx >= 0 && idx < 12) return { key: yr + '-' + String(idx + 1).padStart(2, '0'), label: monthNames[idx] + ' ' + yr };
  }

  return { key: '', label: '' };
}

function getSheetData(sheetName) {
  try {
    assertAuthorized();
    if (!ALLOWED_SHEETS.includes(sheetName)) return { status: 'error', message: 'Akses sheet tidak diizinkan.' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { status: 'error', message: 'Sheet "' + sheetName + '" tidak ditemukan.' };

    // --- KHUSUS HITUNG EST PERFORM: Kolom G..S (col 7..19), Baris 1..26 ---
    if (sheetName === 'HITUNG EST PERFORM') {
      const range = sheet.getRange(1, 7, 26, 13);
      const displayValues = range.getDisplayValues();
      const rawValues = range.getValues();
      const headers = displayValues[0];

      const tableRows = [];
      for (let r = 1; r <= 15; r++) {
        const disp = displayValues[r];
        const raw = rawValues[r];
        if (!disp[0] && !disp[2] && !disp[7] && !disp[9] && !disp[11]) continue;
        tableRows.push({
          rowNumber: r + 1,
          cells: disp,
          rawG: typeof raw[0] === 'number' ? raw[0] : '',
          rawI: typeof raw[2] === 'number' ? raw[2] : '',
          rawN: typeof raw[7] === 'number' ? raw[7] : '',
          rawP: typeof raw[9] === 'number' ? raw[9] : '',
          rawR: typeof raw[11] === 'number' ? raw[11] : ''
        });
      }

      const toPctInput = (raw, disp) => {
        if (typeof raw === 'number' && !isNaN(raw)) {
          return String(disp || '').includes('%') ? Math.round(raw * 10000) / 100 : raw;
        }
        return '';
      };

      const noteData = {
        pbbhPct: toPctInput(rawValues[18][4], displayValues[18][4]),
        fiPct: toPctInput(rawValues[19][4], displayValues[19][4]),
        depl: typeof rawValues[20][4] === 'number' ? rawValues[20][4] : '',
        ovk: typeof rawValues[21][4] === 'number' ? rawValues[21][4] : '',
        komposisi: [
          { rowNumber: 24, jenis: displayValues[23][2] || '', harga: displayValues[23][3] || '', persen: typeof rawValues[23][4] === 'number' ? rawValues[23][4] : '' },
          { rowNumber: 25, jenis: displayValues[24][2] || '', harga: displayValues[24][3] || '', persen: typeof rawValues[24][4] === 'number' ? rawValues[24][4] : '' },
          { rowNumber: 26, jenis: displayValues[25][2] || '', harga: displayValues[25][3] || '', persen: typeof rawValues[25][4] === 'number' ? rawValues[25][4] : '' }
        ]
      };

      const feedOptions = [];
      try {
        const feedRange = sheet.getRange(2, 44, 13, 2).getDisplayValues();
        for (let i = 0; i < feedRange.length; i++) {
          const nama = (feedRange[i][0] || '').trim();
          const harga = (feedRange[i][1] || '').trim();
          if (nama) feedOptions.push({ nama: nama, harga: harga });
        }
      } catch (e) {}

      return { status: 'success', sheetName: sheetName, headers: headers, rows: tableRows, noteData: noteData, feedOptions: feedOptions };
    }

    // --- KHUSUS POAC ---
    if (sheetName === 'POAC') {
      const lastRow = sheet.getLastRow();
      if (lastRow < 2) return { status: 'success', sheetName: sheetName, headers: [], rows: [] };

      const headers = sheet.getRange(2, 1, 1, 8).getDisplayValues()[0];
      if (lastRow < 3) return { status: 'success', sheetName: sheetName, headers: headers, rows: [] };

      const range = sheet.getRange(3, 1, lastRow - 2, 8);
      const displayValues = range.getDisplayValues();
      const rawValues = range.getValues();

      const rows = [];
      let lastFlok = '';
      let lastPlanning = '';

      for (let i = 0; i < displayValues.length; i++) {
        const disp = displayValues[i];
        const raw = rawValues[i];
        if (!disp[0] && !disp[1] && !disp[2] && !disp[3] && !disp[4]) continue;

        if (disp[0].trim()) {
          lastFlok = disp[0].trim();
          lastPlanning = disp[1].trim();
        } else if (disp[1].trim()) {
          lastPlanning = disp[1].trim();
        }

        const checked = raw[5] === true || String(disp[5]).toUpperCase() === 'TRUE';
        let progNum = '';
        if (raw[6] !== '' && typeof raw[6] === 'number' && !isNaN(raw[6])) {
          progNum = (raw[6] <= 1 && String(disp[6]).includes('%')) ? Math.round(raw[6] * 100) : Math.round(raw[6]);
        }

        rows.push({
          rowNumber: i + 3,
          cells: disp,
          effectiveFlok: lastFlok,
          effectivePlanning: lastPlanning,
          isSubFlok: !disp[0].trim(),
          checked: checked,
          progres: progNum
        });
      }
      return { status: 'success', sheetName: sheetName, headers: headers, rows: rows };
    }

    // --- KHUSUS PERF 26 (B3:AE102), SEMBUNYIKAN KOLOM G(5), T(18), U(19), AC(27) ---
    if (sheetName === 'PERF 26') {
      const maxRowLimit = 102;
      const maxRow = Math.min(sheet.getLastRow(), maxRowLimit);
      if (maxRow < 3) return { status: 'success', sheetName: sheetName, headers: [], rows: [] };

      const range = sheet.getRange(3, 2, maxRow - 2, 30);
      const displayValues = range.getDisplayValues();
      const rawValues = range.getValues();
      const fullHeaders = displayValues[0] || [];

      const hiddenIdx = new Set([5, 18, 19, 27]);
      const visibleIndices = [];
      for (let c = 0; c < fullHeaders.length; c++) {
        if (!hiddenIdx.has(c)) visibleIndices.push(c);
      }

      const headers = visibleIndices.map(c => fullHeaders[c]);

      let tsIndex = fullHeaders.findIndex(h => h.trim().toUpperCase() === 'TS');
      if (tsIndex === -1) tsIndex = 23;

      let phIndex = fullHeaders.findIndex(h => h.trim().toUpperCase() === 'PH');
      if (phIndex === -1) phIndex = 29;

      let ipIndex = fullHeaders.findIndex(h => h.trim().toUpperCase().includes('EST IP'));
      if (ipIndex === -1) ipIndex = 17;

      let docIndex = fullHeaders.findIndex(h => {
        const u = h.trim().toUpperCase();
        return u === 'DOC' || u === 'JENIS DOC' || u === 'STRAIN' || u === 'BOX DOC' || (u.includes('DOC') && !u.includes('TGL') && !u.includes('HARGA'));
      });
      if (docIndex === -1 && fullHeaders.length > 24) docIndex = 24;

      let pakanIndex = fullHeaders.findIndex(h => {
        const u = h.trim().toUpperCase();
        return u === 'PAKAN' || u === 'JENIS PAKAN' || u === 'MERK PAKAN' || u === 'CODE PAKAN' || (u.includes('PAKAN') && !u.includes('TONASE') && !u.includes('SAK'));
      });
      if (pakanIndex === -1 && fullHeaders.length > 25) pakanIndex = 25;

      let statusIndex = fullHeaders.findIndex(h => {
        const u = h.trim().toUpperCase();
        return u === 'STATUS' || u.includes('STATUS');
      });
      if (statusIndex === -1 && fullHeaders.length > 28) statusIndex = 28;

      const dateColCandidates = [];
      fullHeaders.forEach((h, idx) => {
        const up = h.trim().toUpperCase();
        if (up.includes('EST TGL FINAL') || up.includes('TGL FINAL')) dateColCandidates.unshift(idx);
        else if (up.includes('TGL') || up.includes('TANGGAL')) dateColCandidates.push(idx);
      });
      if (dateColCandidates.length === 0) dateColCandidates.push(3, 2);

      const tz = ss.getSpreadsheetTimeZone();
      const rows = [];

      for (let i = 1; i < displayValues.length; i++) {
        const fullRow = displayValues[i];
        const fullRaw = rawValues[i];
        const actualRowNum = i + 3;
        const labelNo = (fullRow[0] || '').trim().toUpperCase();
        const flok = (fullRow[1] || '').trim();
        if (actualRowNum === maxRowLimit || labelNo === 'TOTAL' || !flok) continue;

        const cells = visibleIndices.map(c => fullRow[c]);
        const rawCells = visibleIndices.map(c => (typeof fullRaw[c] === 'number' && !isNaN(fullRaw[c])) ? fullRaw[c] : '');

        const ipRaw = fullRaw[ipIndex];
        const ipNum = typeof ipRaw === 'number' && !isNaN(ipRaw)
          ? ipRaw
          : (parseFloat(String(fullRow[ipIndex] || '0').replace(/\./g, '').replace(',', '.')) || 0);

        let bInfo = { key: '', label: '' };
        for (let d = 0; d < dateColCandidates.length; d++) {
          const cIdx = dateColCandidates[d];
          bInfo = parseMonthInfo_(fullRaw[cIdx], fullRow[cIdx], tz);
          if (bInfo.key) break;
        }
        if (!bInfo.key) {
          for (let c = 0; c < fullRaw.length; c++) {
            if (fullRaw[c] instanceof Date) {
              bInfo = parseMonthInfo_(fullRaw[c], fullRow[c], tz);
              if (bInfo.key) break;
            }
          }
        }

        rows.push({
          rowNumber: actualRowNum,
          cells: cells,
          rawCells: rawCells,
          tsRaw: tsIndex >= 0 ? (fullRow[tsIndex] || '').trim() : '',
          ts: tsIndex >= 0 ? normalizeTsAlias_(fullRow[tsIndex]) : '',
          ph: phIndex >= 0 ? (fullRow[phIndex] || '').trim() : '',
          doc: docIndex >= 0 ? (fullRow[docIndex] || '').trim() : '',
          pakan: pakanIndex >= 0 ? (fullRow[pakanIndex] || '').trim() : '',
          status: statusIndex >= 0 ? (fullRow[statusIndex] || '').trim() : '',
          ipNum: ipNum,
          bulanKey: bInfo.key,
          bulanLabel: bInfo.label
        });
      }
      return { status: 'success', sheetName: sheetName, headers: headers, rows: rows };
    }

    // --- UNTUK MAPPING ---
    const lastRow = sheet.getLastRow();
    const lastCol = Math.min(sheet.getLastColumn(), 25);
    if (lastRow === 0 || lastCol === 0) return { status: 'success', headers: [], rows: [], sheetName: sheetName };

    const displayValues = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    const headers = displayValues[0];
    const colTglIdx = headers.findIndex(h => h.trim().toUpperCase() === 'TANGGAL PROSPEK TERBARU');
    const tglRawCol = colTglIdx >= 0 ? sheet.getRange(1, colTglIdx + 1, lastRow, 1).getValues() : [];
    const tz = ss.getSpreadsheetTimeZone();

    const rows = [];
    for (let i = 1; i < displayValues.length; i++) {
      const row = displayValues[i];
      if (row[0] === '' && row[2] === '') continue;

      let tglIso = '';
      if (colTglIdx >= 0) {
        const rawDate = tglRawCol[i][0];
        tglIso = rawDate instanceof Date ? Utilities.formatDate(rawDate, tz, 'yyyy-MM-dd') : (row[colTglIdx] || '');
      }

      rows.push({ rowNumber: i + 1, cells: row, tglIso: tglIso });
    }
    return { status: 'success', sheetName: sheetName, headers: headers, rows: rows };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 3B. UPDATE HITUNG EST PERFORM (BARIS & NOTE)
// ==========================================
function updateEstPerformRow(rowNumber, popVal, umurVal, kematianVal, pakanZakVal, rVal) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('HITUNG EST PERFORM');
    if (!sheet) return { status: 'error', message: 'Sheet HITUNG EST PERFORM tidak ditemukan.' };

    const setIfNum = (col, val) => {
      if (val !== '' && val !== null && val !== undefined && !isNaN(Number(val))) {
        sheet.getRange(rowNumber, col).setValue(Number(val));
      }
    };

    setIfNum(7, popVal);
    setIfNum(9, umurVal);
    setIfNum(14, kematianVal);
    setIfNum(16, pakanZakVal);
    setIfNum(18, rVal);

    SpreadsheetApp.flush();
    const refreshed = getSheetData('HITUNG EST PERFORM');
    refreshed.message = 'Baris ' + rowNumber + ' berhasil diperbarui!';
    return refreshed;
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function updateEstPerformNote(note) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('HITUNG EST PERFORM');
    if (!sheet) return { status: 'error', message: 'Sheet HITUNG EST PERFORM tidak ditemukan.' };

    if (note.pbbhPct !== '' && note.pbbhPct !== undefined && !isNaN(Number(note.pbbhPct))) {
      sheet.getRange('K19').setValue(Number(note.pbbhPct) / 100).setNumberFormat('0%');
    }
    if (note.fiPct !== '' && note.fiPct !== undefined && !isNaN(Number(note.fiPct))) {
      sheet.getRange('K20').setValue(Number(note.fiPct) / 100).setNumberFormat('0%');
    }
    if (note.depl !== '' && note.depl !== undefined && !isNaN(Number(note.depl))) {
      sheet.getRange('K21').setValue(Number(note.depl));
    }
    if (note.ovk !== '' && note.ovk !== undefined && !isNaN(Number(note.ovk))) {
      sheet.getRange('K22').setValue(Number(note.ovk));
    }

    if (Array.isArray(note.komposisi)) {
      note.komposisi.forEach(item => {
        const r = Number(item.rowNumber);
        if (r >= 24 && r <= 26) {
          sheet.getRange(r, 9).setValue(item.jenis || '');
          if (item.persen !== '' && item.persen !== undefined && !isNaN(Number(item.persen))) {
            sheet.getRange(r, 11).setValue(Number(item.persen));
          }
        }
      });
    }

    SpreadsheetApp.flush();
    const refreshed = getSheetData('HITUNG EST PERFORM');
    refreshed.message = 'Note & Komposisi Pakan berhasil diperbarui!';
    return refreshed;
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 4. UPDATE REALTIME & INPUT POAC & MAPPING
// ==========================================
function updatePoacRow(rowNumber, isChecked, progresVal) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('POAC');
    if (!sheet) return { status: 'error', message: 'Sheet POAC tidak ditemukan.' };

    const chk = Boolean(isChecked);
    sheet.getRange(rowNumber, 6).setValue(chk);

    const progCell = sheet.getRange(rowNumber, 7);
    let progNum = '';
    if (progresVal !== '' && progresVal !== null && progresVal !== undefined && !isNaN(Number(progresVal))) {
      progNum = Math.max(0, Math.min(100, Number(progresVal)));
      progCell.setValue(progNum / 100).setNumberFormat('0%');
    } else {
      progCell.clearContent();
    }

    const statusCell = sheet.getRange(rowNumber, 8);
    const existingFormula = statusCell.getFormula();
    if (!existingFormula) {
      let newStatus = 'Berjalan';
      if (chk || progNum === 100) newStatus = 'Selesai';
      else if (progNum !== '' && progNum > 0) newStatus = 'Berjalan (' + progNum + '%)';
      statusCell.setValue(newStatus);
    }

    SpreadsheetApp.flush();
    return {
      status: 'success',
      updatedStatus: statusCell.getDisplayValue(),
      checked: chk,
      progres: progNum,
      message: 'Baris ' + rowNumber + ' POAC diperbarui!'
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function simpanPoac(data) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('POAC');
    if (!sheet) return { status: 'error', message: 'Sheet POAC tidak ditemukan.' };

    const newRow = Math.max(sheet.getLastRow() + 1, 3);
    const progNum = data.progres !== '' && data.progres !== undefined && !isNaN(Number(data.progres))
      ? Math.max(0, Math.min(100, Number(data.progres)))
      : 0;

    let actuatingVal = (data.actuating || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(actuatingVal)) {
      const p = actuatingVal.split('-');
      actuatingVal = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    sheet.getRange(newRow, 1, 1, 5).setValues([[
      (data.namaFlok || '').trim(),
      (data.planning || '').trim(),
      (data.organizing || '').trim(),
      actuatingVal,
      (data.control || '').trim()
    ]]);

    const chkCell = sheet.getRange(newRow, 6);
    chkCell.insertCheckboxes();
    chkCell.setValue(false);

    if (progNum > 0) {
      sheet.getRange(newRow, 7).setValue(progNum / 100).setNumberFormat('0%');
    }

    const statusCell = sheet.getRange(newRow, 8);
    const prevFormulaR1C1 = newRow > 3 ? sheet.getRange(newRow - 1, 8).getFormulaR1C1() : '';
    if (prevFormulaR1C1) {
      statusCell.setFormulaR1C1(prevFormulaR1C1);
    } else {
      statusCell.setValue(progNum >= 100 ? 'Selesai' : (progNum > 0 ? 'Berjalan (' + progNum + '%)' : 'Berjalan'));
    }

    SpreadsheetApp.flush();
    return { status: 'success', message: 'Data POAC berhasil ditambahkan ke spreadsheet!' };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function updateMappingRow(rowNumber, tglProspekBaru, umurBaru) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('MAPPING');
    if (!sheet) return { status: 'error', message: 'Sheet MAPPING tidak ditemukan.' };

    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    const colTgl = headers.findIndex(h => h.trim().toUpperCase() === 'TANGGAL PROSPEK TERBARU') + 1;
    const colUmur = headers.findIndex(h => h.trim().toUpperCase() === 'UMUR') + 1;
    if (colTgl === 0 || colUmur === 0) return { status: 'error', message: 'Kolom tidak ditemukan.' };

    if (tglProspekBaru !== undefined && tglProspekBaru !== null) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(tglProspekBaru)) {
        const p = tglProspekBaru.split('-');
        sheet.getRange(rowNumber, colTgl).setValue(new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
      } else {
        sheet.getRange(rowNumber, colTgl).setValue(tglProspekBaru);
      }
    }
    if (umurBaru !== undefined && umurBaru !== null) {
      const num = Number(umurBaru);
      sheet.getRange(rowNumber, colUmur).setValue(umurBaru !== '' && !isNaN(num) ? num : umurBaru);
    }
    return { status: 'success', message: 'Baris ' + rowNumber + ' berhasil diperbarui!' };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 5. PANEN & RHPP (FORMAT ZAK, 1 ZAK = 50 KG)
// ==========================================
function getSavedPanenFlocks_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('DATA_PANEN_RHPP');
  if (!sheet || sheet.getLastRow() < 2) return [];

  const lastRow = sheet.getLastRow();
  const readCols = Math.min(Math.max(sheet.getLastColumn(), 23), 25);
  const values = sheet.getRange(2, 1, lastRow - 1, readCols).getValues();
  const list = [];

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const namaFlok = String(row[1] || '').trim();
    if (!namaFlok) continue;

    list.push({
      rowNumber: i + 2,
      namaFlok: namaFlok,
      populasi: Number(row[2]) || 0,
      deplesi: Number(row[3]) || 0,
      pakanTerkirim: Number(row[5]) || 0,
      pakanTerpakai: Number(row[6]) || 0,
      rincianPakan: String(row[8] || ''),
      totalOvk: Number(row[9]) || 0,
      rincianDo: String(row[22] || ''),
      catatanWa: String(row[23] || ''),
      rincianStok: String(row[24] || '')
    });
  }
  return list;
}

function getPanenConfig() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const panenSheet = ss.getSheetByName('PANEN');
    const stdSheet = ss.getSheetByName('STD');

    if (!panenSheet) return { status: 'error', message: 'Sheet PANEN tidak ditemukan.' };

    const bwRaw = panenSheet.getRange('A2:B24').getValues();
    const bwTiers = [];
    for (let i = 0; i < bwRaw.length; i++) {
      const bw = typeof bwRaw[i][0] === 'number' ? bwRaw[i][0] : parseFloat(String(bwRaw[i][0] || '').replace(',', '.'));
      const harga = typeof bwRaw[i][1] === 'number' ? bwRaw[i][1] : parseFloat(String(bwRaw[i][1] || '').replace(/[^0-9]/g, ''));
      if (!isNaN(bw) && !isNaN(harga)) bwTiers.push({ bwMin: bw, harga: harga });
    }
    bwTiers.sort((a, b) => a.bwMin - b.bwMin);

    const feedRaw = panenSheet.getRange('D2:F10').getValues();
    const feeds = [];
    for (let i = 0; i < feedRaw.length; i++) {
      const nama = String(feedRaw[i][0] || '').trim();
      const harga = typeof feedRaw[i][1] === 'number' ? feedRaw[i][1] : parseFloat(String(feedRaw[i][1] || '').replace(/[^0-9]/g, ''));
      const jenis = String(feedRaw[i][2] || '').trim().toUpperCase();
      if (nama && !isNaN(harga)) {
        feeds.push({ nama: nama, harga: harga, jenis: jenis });
      }
    }

    const docRaw = panenSheet.getRange('E13').getValue();
    const hargaDoc = typeof docRaw === 'number' ? docRaw : (parseFloat(String(docRaw || '8800').replace(/[^0-9]/g, '')) || 8800);

    const stdList = [];
    if (stdSheet && stdSheet.getLastRow() >= 3) {
      const stdRaw = stdSheet.getRange(3, 1, stdSheet.getLastRow() - 2, 2).getValues();
      for (let i = 0; i < stdRaw.length; i++) {
        const bw = typeof stdRaw[i][0] === 'number' ? stdRaw[i][0] : parseFloat(String(stdRaw[i][0] || '').replace(',', '.'));
        const fcr = typeof stdRaw[i][1] === 'number' ? stdRaw[i][1] : parseFloat(String(stdRaw[i][1] || '').replace(',', '.'));
        if (!isNaN(bw) && !isNaN(fcr)) stdList.push({ bw: bw, fcr: fcr });
      }
    }

    return {
      status: 'success',
      bwTiers: bwTiers,
      feeds: feeds,
      hargaDoc: hargaDoc,
      stdList: stdList,
      savedFlocks: getSavedPanenFlocks_()
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function simpanDataPanen(payload) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('DATA_PANEN_RHPP');

    if (!sheet) {
      sheet = ss.insertSheet('DATA_PANEN_RHPP');
      const headers = [
        'Waktu Input', 'Nama Flok', 'Populasi (Ekor)', 'Deplesi (Ekor)', 'DH (%)',
        'Pakan Terkirim (Zak)', 'Pakan Terpakai (Zak)', 'Sisa Pakan (Zak)', 'Rincian Pakan',
        'Total OVK (Rp)', 'Umur Rataan (Hari)', 'Total Ekoran Panen', 'Total Tonase (Kg)',
        'BW Rataan (Kg)', 'FCR Aktual', 'FCR STD', 'Diff FCR', 'IP',
        'Total Beli DOC (Rp)', 'Total Beli Pakan (Rp)', 'Total Jual Daging (Rp)',
        'RHPP / Penghasilan Plasma (Rp)', 'Rincian DO Panen', 'Catatan / Nb', 'Rincian Est. Stok'
      ];
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#064e3b').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    } else {
      if (sheet.getLastColumn() < 24) {
        sheet.getRange(1, 24).setValue('Catatan / Nb').setFontWeight('bold').setBackground('#064e3b').setFontColor('#ffffff');
      }
      if (sheet.getLastColumn() < 25) {
        sheet.getRange(1, 25).setValue('Rincian Est. Stok').setFontWeight('bold').setBackground('#064e3b').setFontColor('#ffffff');
      }
    }

    const rowValues = [
      new Date(),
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
      payload.rincianStok || ''
    ];

    const targetRow = Number(payload.rowNumber);
    let msg = '';
    if (targetRow >= 2 && targetRow <= sheet.getLastRow()) {
      sheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
      msg = 'Data Panen & RHPP flok "' + payload.namaFlok + '" berhasil diperbarui!';
    } else {
      sheet.appendRow(rowValues);
      msg = 'Data Panen & RHPP flok "' + payload.namaFlok + '" berhasil disimpan!';
    }

    SpreadsheetApp.flush();
    return {
      status: 'success',
      message: msg,
      savedFlocks: getSavedPanenFlocks_()
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

// ==========================================
// 6. SIMPAN LAPORAN PROSPEK
// ==========================================
function simpanLaporan(data) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('LAPORAN_PROSPEK');
    if (!sheet) {
      sheet = ss.insertSheet('LAPORAN_PROSPEK');
      sheet.appendRow([
        'Waktu Input', 'Tanggal Prospek', 'Jumlah Kunjungan', 'Nama Flok / Peternak',
        'Profesi', 'Nomor HP', 'Alamat', 'Zona', 'Populasi', 'Jml Kandang',
        'Status Kandang', 'Ukuran Kandang', 'Umur Ayam (Hari)', 'Kemitraan',
        'Lama Gabung', 'Record IP', 'Record RHPP', 'Info Pelanggan',
        'Minat Gabung', 'Keluh Kesah', 'Informasi Tambahan'
      ]);
      sheet.getRange(1, 1, 1, 21).setFontWeight('bold').setBackground('#E2E8F0');
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([
      new Date(), data.tglProspek || '', data.jmlKunjungan || '', data.namaFlok || '',
      data.profesi || '', "'" + (data.nomorHp || ''), data.alamat || '', data.zona || '',
      data.populasi || '', data.jumlahKandang || '', data.statusKandang || '',
      data.ukuranKandang || '', data.umurAyam || '', data.kemitraan || '',
      data.lamaGabung || '', data.recordIp || '', data.recordRhpp || '',
      data.infoPelanggan || '', data.minatGabung || '', data.keluhKesah || '', data.infoTambahan || ''
    ]);
    return { status: 'success', message: 'Data prospek berhasil disimpan!' };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}
// ==========================================
// 7. PLAN HARIAN MINGGUAN (10 PERSONEL: TS, SS, ET, PH)
// ==========================================
function getSavedWeeklyPlanList_(ss) {
  const sheet = ss.getSheetByName('PLAN_HARIAN_MINGGUAN');
  if (!sheet || sheet.getLastRow() < 2) return [];
  const tz = ss.getSpreadsheetTimeZone();
  const raw = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  const disp = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  const seen = {};
  for (let i = 0; i < raw.length; i++) {
    let key = '';
    if (raw[i][0] instanceof Date && !isNaN(raw[i][0].getTime())) {
      key = Utilities.formatDate(raw[i][0], tz, 'yyyy-MM-dd');
    } else {
      key = String(disp[i][0] || '').trim();
    }
    if (key) seen[key] = true;
  }
  return Object.keys(seen).sort().reverse();
}

function getWeeklyPlanConfig() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const flokSet = {};

    const addFromSheet = (sheetName, startRow, colIdx) => {
      try {
        const sh = ss.getSheetByName(sheetName);
        if (!sh || sh.getLastRow() < startRow) return;
        const vals = sh.getRange(startRow, colIdx, Math.min(sh.getLastRow() - startRow + 1, 200), 1).getDisplayValues();
        for (let i = 0; i < vals.length; i++) {
          const name = String(vals[i][0] || '').trim();
          if (name && name.toUpperCase() !== 'TOTAL' && name.toUpperCase() !== 'FLOK' && name.toUpperCase() !== 'PLASMA' && name.toUpperCase() !== 'NAMA FLOK') {
            flokSet[name] = true;
          }
        }
      } catch (e) {}
    };

    addFromSheet('PERF 26', 4, 3);
    addFromSheet('PLASMA KSM MGT', 2, 2);
    addFromSheet('MASTER POPULASI', 2, 2);

    return {
      status: 'success',
      flokSuggestions: Object.keys(flokSet).sort(),
      savedWeeks: getSavedWeeklyPlanList_(ss)
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function getWeeklyPlanData(weekStartIso) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('PLAN_HARIAN_MINGGUAN');
    const targetWeek = String(weekStartIso || '').trim();
    const planMap = {};

    if (!sheet || sheet.getLastRow() < 2 || !targetWeek) {
      return { status: 'success', weekStart: targetWeek, planMap: planMap };
    }

    const tz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    const rawVals = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
    const dispVals = sheet.getRange(2, 1, lastRow - 1, 7).getDisplayValues();

    for (let i = 0; i < rawVals.length; i++) {
      let rowWeek = '';
      if (rawVals[i][0] instanceof Date && !isNaN(rawVals[i][0].getTime())) {
        rowWeek = Utilities.formatDate(rawVals[i][0], tz, 'yyyy-MM-dd');
      } else {
        rowWeek = String(dispVals[i][0] || '').trim();
      }
      if (rowWeek !== targetWeek) continue;

      let rowTgl = '';
      if (rawVals[i][2] instanceof Date && !isNaN(rawVals[i][2].getTime())) {
        rowTgl = Utilities.formatDate(rawVals[i][2], tz, 'yyyy-MM-dd');
      } else {
        rowTgl = String(dispVals[i][2] || '').trim();
      }
      const nama = String(dispVals[i][4] || '').trim();
      const jsonStr = String(dispVals[i][6] || '').trim();
      if (!rowTgl || !nama) continue;

      let items = [];
      try {
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed)) items = parsed;
      } catch (e) {
        const fallbackText = String(dispVals[i][5] || '').trim();
        if (fallbackText) items = [{ tujuan: fallbackText, kegiatan: [] }];
      }

      if (!planMap[rowTgl]) planMap[rowTgl] = {};
      planMap[rowTgl][nama] = items;
    }

    return { status: 'success', weekStart: targetWeek, planMap: planMap };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function simpanWeeklyPlan(payload) {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const weekStart = String((payload && payload.weekStart) || '').trim();
    const entries = (payload && Array.isArray(payload.entries)) ? payload.entries : [];

    if (!weekStart) return { status: 'error', message: 'Tanggal mulai minggu (Senin) wajib diisi.' };

    let sheet = ss.getSheetByName('PLAN_HARIAN_MINGGUAN');
    const headers = ['Minggu Mulai', 'Hari', 'Tanggal', 'Role', 'Nama', 'Ringkasan Plan', 'Detail JSON', 'Waktu Update'];

    if (!sheet) {
      sheet = ss.insertSheet('PLAN_HARIAN_MINGGUAN');
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    }

    const tz = ss.getSpreadsheetTimeZone();
    const keptRows = [];
    if (sheet.getLastRow() >= 2) {
      const existingRaw = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
      const existingDisp = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
      for (let i = 0; i < existingRaw.length; i++) {
        let rw = '';
        if (existingRaw[i][0] instanceof Date && !isNaN(existingRaw[i][0].getTime())) {
          rw = Utilities.formatDate(existingRaw[i][0], tz, 'yyyy-MM-dd');
        } else {
          rw = String(existingDisp[i][0] || '').trim();
        }
        if (rw !== weekStart) {
          keptRows.push(existingRaw[i]);
        }
      }
    }

    const now = new Date();
    const newRows = entries.map(ent => [
      "'" + weekStart,
      ent.hari || '',
      "'" + (ent.tanggal || ''),
      ent.role || '',
      ent.nama || '',
      ent.ringkasan || '',
      JSON.stringify(ent.items || []),
      now
    ]);

    const finalRows = keptRows.concat(newRows);
    const oldLastRow = sheet.getLastRow();
    if (oldLastRow >= 2) {
      sheet.getRange(2, 1, oldLastRow - 1, 8).clearContent();
    }
    if (finalRows.length > 0) {
      sheet.getRange(2, 1, finalRows.length, 8).setValues(finalRows);
    }

    SpreadsheetApp.flush();
    return {
      status: 'success',
      message: 'Plan Mingguan (mulai ' + weekStart + ') berhasil disimpan (' + newRows.length + ' jadwal)!',
      savedWeeks: getSavedWeeklyPlanList_(ss)
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}
// ==========================================
// 8. TS PROFILING 360° (PERFORMA, PLAN CI, POAC, AMPUAN)
// ==========================================

// ==========================================
// 11. RESUME PROSPEK PER TS (AUTO-DETECT KOLOM A/B/C & SHEET DINAMIS)
// ==========================================
function getResumeProspekData() {
  try {
    assertAuthorized();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('RESUME PROSPEK PER TS') ||
      ss.getSheets().find(s => s.getName().toUpperCase().indexOf('RESUME PROSPEK') !== -1);
    if (!sheet) {
      return { status: 'error', message: 'Sheet "RESUME PROSPEK PER TS" tidak ditemukan di spreadsheet.' };
    }

    const lastRow = Math.max(sheet.getLastRow(), 30);
    const lastCol = Math.max(sheet.getLastColumn(), 15);
    const disp = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    const raw = sheet.getRange(1, 1, lastRow, lastCol).getValues();

    const toNum = (v) => {
      if (typeof v === 'number' && !isNaN(v)) return v;
      let s = String(v || '').replace(/%/g, '').trim();
      if (!s) return 0;
      // Handle Indonesian thousands separator (e.g. 1.099.500) vs decimal comma (e.g. 1,67)
      if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else if (s.indexOf(',') !== -1 && s.indexOf('.') === -1) {
        s = s.replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
      const n = parseFloat(s);
      return isNaN(n) ? 0 : n;
    };

    const toPctVal = (rVal, dVal) => {
      if (typeof rVal === 'number' && !isNaN(rVal)) {
        return String(dVal || '').indexOf('%') !== -1 ? Math.round(rVal * 1000) / 10 : rVal;
      }
      return toNum(dVal);
    };

    // Auto-deteksi baris & indeks kolom "NAMA TS" (bisa di Kolom A, B, atau C)
    let mainHeaderIdx = -1;
    let mainTsCol = 0;
    let matrixHeaderIdx = -1;
    let matrixTsCol = 0;

    for (let r = 0; r < disp.length; r++) {
      for (let c = 0; c < disp[r].length; c++) {
        const cellUp = String(disp[r][c] || '').trim().toUpperCase();
        if (cellUp === 'NAMA TS') {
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

    const tsRows = [];
    let totalRow = null;

    if (mainHeaderIdx !== -1) {
      const hdr = disp[mainHeaderIdx];
      const findMainCol = (keywords, fallbackOffset) => {
        for (let k = 0; k < keywords.length; k++) {
          for (let c = mainTsCol + 1; c < hdr.length; c++) {
            const h = String(hdr[c] || '').trim().toUpperCase();
            if (h && h.indexOf(keywords[k]) !== -1) return c;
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
        const nameRaw = String(disp[r][mainTsCol] || '').trim();
        if (!nameRaw) continue;
        const upper = nameRaw.toUpperCase();
        if (upper.indexOf('MATRIKS') !== -1 || upper === 'NAMA TS') break;

        const item = {
          tsRaw: nameRaw,
          tsKey: normalizeTsAlias_(nameRaw),
          totalProspek: Math.round(toNum(raw[r][cTotProsp] !== '' ? raw[r][cTotProsp] : disp[r][cTotProsp])),
          totalProspekDisp: disp[r][cTotProsp] || '0',
          freqPerMinggu: Math.round(toNum(raw[r][cFreq] !== '' ? raw[r][cFreq] : disp[r][cFreq]) * 100) / 100,
          freqPerMingguDisp: disp[r][cFreq] || '0',
          rataMinatPct: toPctVal(raw[r][cMinat], disp[r][cMinat]),
          rataMinatDisp: disp[r][cMinat] || '0%',
          prospekPotensial: Math.round(toNum(raw[r][cPotensial] !== '' ? raw[r][cPotensial] : disp[r][cPotensial])),
          prospekPotensialDisp: disp[r][cPotensial] || '0',
          totalPopulasi: Math.round(toNum(raw[r][cTotPop] !== '' ? raw[r][cTotPop] : disp[r][cTotPop])),
          totalPopulasiDisp: disp[r][cTotPop] || '0',
          rataPopulasi: Math.round(toNum(raw[r][cAvgPop] !== '' ? raw[r][cAvgPop] : disp[r][cAvgPop])),
          rataPopulasiDisp: disp[r][cAvgPop] || '0',
          rataKunjungan: Math.round(toNum(raw[r][cKunj] !== '' ? raw[r][cKunj] : disp[r][cKunj]) * 10) / 10,
          rataKunjunganDisp: disp[r][cKunj] || '0',
          kontribusiPct: toPctVal(raw[r][cKontrib], disp[r][cKontrib]),
          kontribusiDisp: disp[r][cKontrib] || '0%'
        };

        if (upper.indexOf('TOTAL') !== -1) {
          totalRow = item;
          break;
        } else {
          tsRows.push(item);
        }
      }
    }

    // Baca Matriks Mingguan
    let weekHeaders = [];
    const matrixRows = [];
    let matrixTotalRow = null;

    if (matrixHeaderIdx !== -1) {
      const hdrRow = disp[matrixHeaderIdx];
      let endCol = hdrRow.length;
      while (endCol > matrixTsCol + 1 && !String(hdrRow[endCol - 1] || '').trim()) {
        endCol--;
      }
      weekHeaders = hdrRow.slice(matrixTsCol + 1, endCol).map((h, idx) => String(h || ('Mgg ' + (idx + 1))).trim());

      for (let r = matrixHeaderIdx + 1; r < disp.length; r++) {
        const nameRaw = String(disp[r][matrixTsCol] || '').trim();
        if (!nameRaw) continue;
        const upper = nameRaw.toUpperCase();
        const counts = [];
        for (let c = matrixTsCol + 1; c < endCol; c++) {
          counts.push(Math.round(toNum(raw[r][c] !== '' ? raw[r][c] : disp[r][c])));
        }
        const mObj = {
          tsRaw: nameRaw,
          tsKey: normalizeTsAlias_(nameRaw),
          counts: counts,
          sum: counts.reduce((a, b) => a + b, 0)
        };
        if (upper.indexOf('TOTAL') !== -1) {
          matrixTotalRow = mObj;
          break;
        } else {
          matrixRows.push(mObj);
        }
      }
    }

    // Baca detail prospek per TS dari sheet MASTER PROSPEK PER TS atau LAPORAN_PROSPEK
    const detailItems = [];
    const masterSheet = ss.getSheetByName('MASTER PROSPEK PER TS') ||
      ss.getSheets().find(s => s.getName().toUpperCase().indexOf('MASTER PROSPEK') !== -1) ||
      ss.getSheetByName('LAPORAN_PROSPEK');

    if (masterSheet && masterSheet.getLastRow() > 1) {
      const mLastRow = masterSheet.getLastRow();
      const mLastCol = masterSheet.getLastColumn();
      const mDisp = masterSheet.getRange(1, 1, mLastRow, mLastCol).getDisplayValues();
      const mRaw = masterSheet.getRange(1, 1, mLastRow, mLastCol).getValues();

      let mHdrIdx = 0;
      for (let r = 0; r < Math.min(6, mDisp.length); r++) {
        const rowUpper = mDisp[r].map(x => String(x || '').trim().toUpperCase());
        if (rowUpper.some(h => h.indexOf('FLOK') !== -1 || h.indexOf('PETERNAK') !== -1 || h === 'NAMA TS' || h === 'TS')) {
          mHdrIdx = r;
          break;
        }
      }
      const mHdrs = mDisp[mHdrIdx].map(x => String(x || '').trim().toUpperCase());
      const findCol = (keywords) => {
        for (let k = 0; k < keywords.length; k++) {
          const idx = mHdrs.findIndex(h => h === keywords[k] || h.indexOf(keywords[k]) !== -1);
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
        const row = mDisp[r];
        const flokVal = idxFlok !== -1 ? String(row[idxFlok] || '').trim() : '';
        const tsVal = idxTs !== -1 ? String(row[idxTs] || '').trim() : '';
        if (!flokVal && !tsVal) continue;
        if (flokVal.toUpperCase().indexOf('TOTAL') !== -1 || tsVal.toUpperCase().indexOf('TOTAL') !== -1) continue;

        const minatPctVal = idxMinat !== -1 ? toPctVal(mRaw[r][idxMinat], row[idxMinat]) : 0;
        detailItems.push({
          rowNumber: r + 1,
          tsRaw: tsVal,
          tsKey: normalizeTsAlias_(tsVal),
          tglProspek: idxTgl !== -1 ? (row[idxTgl] || '-') : '-',
          kunjungan: idxKunj !== -1 ? (row[idxKunj] || '-') : '-',
          namaFlok: flokVal || '-',
          nomorHp: idxHp !== -1 ? (row[idxHp] || '-') : '-',
          alamat: idxAlamat !== -1 ? (row[idxAlamat] || '-') : '-',
          populasi: idxPop !== -1 ? toNum(mRaw[r][idxPop] !== '' ? mRaw[r][idxPop] : row[idxPop]) : 0,
          populasiDisp: idxPop !== -1 ? (row[idxPop] || '-') : '-',
          kemitraan: idxMitra !== -1 ? (row[idxMitra] || '-') : '-',
          minat: idxMinat !== -1 ? (row[idxMinat] || '-') : '-',
          minatNum: minatPctVal,
          keluhKesah: idxKeluh !== -1 ? (row[idxKeluh] || '-') : '-'
        });
      }
    }

    return {
      status: 'success',
      tsRows: tsRows,
      totalRow: totalRow,
      weekHeaders: weekHeaders,
      matrixRows: matrixRows,
      matrixTotalRow: matrixTotalRow,
      detailItems: detailItems
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}

function getTsProfileBundle() {
  try {
    assertAuthorized();
    const perfRes = getSheetData('PERF 26');
    const ciRes = getPlanCIData();
    const ampRes = getAmpuanData();
    const poacRes = getSheetData('POAC');
    const resumeProspekRes = getResumeProspekData();

    const tsSet = {};
    const tsFullNames = Object.assign({}, TS_FULLNAME_DEFAULTS);
    TS_CANONICAL_ORDER.forEach(name => { tsSet[name] = true; });

    const registerRawTs = (rawVal) => {
      const rawClean = String(rawVal || '').trim().toUpperCase();
      if (!rawClean) return '';
      const key = normalizeTsAlias_(rawClean);
      if (key) {
        tsSet[key] = true;
        // Jika rawClean lebih panjang dari inisialnya (misal BRAMANTHAYOGA WIDIGDAYANA), simpan sebagai nama lengkap
        if (rawClean !== key && rawClean.length > (tsFullNames[key] || '').length) {
          tsFullNames[key] = rawClean;
        }
      }
      return key;
    };

    if (ampRes && ampRes.status === 'success' && Array.isArray(ampRes.tsSections)) {
      ampRes.tsSections.forEach(sec => {
        const k = registerRawTs(sec.ts);
        if (k) sec.tsKey = k;
      });
    }
    if (perfRes && perfRes.status === 'success' && Array.isArray(perfRes.rows)) {
      perfRes.rows.forEach(r => {
        const rawTs = r.tsRaw || r.ts;
        const k = registerRawTs(rawTs);
        if (k) r.ts = k;
      });
    }
    if (ciRes && ciRes.status === 'success' && Array.isArray(ciRes.weeks)) {
      ciRes.weeks.forEach(w => {
        (w.items || []).forEach(it => {
          const k = registerRawTs(it.ts);
          if (k) it.tsKey = k;
        });
      });
    }

    // Dinamis: jika ada TS lain di luar 6 canonical yang merupakan inisial dari nama panjang lain, satukan otomatis
    const rawKeys = Object.keys(tsSet);
    const aliasMergeMap = {};
    rawKeys.forEach(shortK => {
      rawKeys.forEach(longK => {
        if (shortK !== longK && shortK.length >= 3 && longK.length > shortK.length) {
          const words = longK.split(/[^A-Z0-9]+/).filter(Boolean);
          if (words.indexOf(shortK) !== -1 || longK.indexOf(shortK) === 0) {
            aliasMergeMap[longK] = shortK;
            if (!tsFullNames[shortK] || longK.length > tsFullNames[shortK].length) {
              tsFullNames[shortK] = longK;
            }
            delete tsSet[longK];
          }
        }
      });
    });

    const tsList = Object.keys(tsSet).sort((a, b) => {
      const ia = TS_CANONICAL_ORDER.indexOf(a);
      const ib = TS_CANONICAL_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    return {
      status: 'success',
      tsList: tsList,
      tsFullNames: tsFullNames,
      aliasMergeMap: aliasMergeMap,
      perf: perfRes,
      planCi: ciRes,
      ampuan: ampRes,
      poac: poacRes,
      resumeProspek: resumeProspekRes
    };
  } catch (error) {
    return { status: 'error', message: error.toString() };
  }
}
