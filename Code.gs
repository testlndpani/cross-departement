/**
 * Portal Pelatihan — Backend Google Apps Script
 * ------------------------------------------------------------
 * Menghubungkan index.html (GitHub Pages) dengan Google Sheets.
 *
 *  - Sheet baca peserta  : "INDUKSI AREA SPECIFIC" (header baris 1, termasuk hasil rumus)
 *  - Sheet tulis peserta : "[STATIS] Data Manual" (target Tambah/Edit/Hapus manual)
 *      Timestamp_Submit | ID_Karyawan | Nama_Karyawan | Company |
 *      Nama_Trainer | Tanggal_Training | Nama Pelatihan | Sumber Data
 *  - Sheet TNA           : "TNA" (dibuat otomatis jika belum ada)
 *
 * CARA PAKAI (ringkas, detail ada di README):
 *  1. Jalankan fungsi setup() sekali -> setujui izin akses.
 *  2. Deploy > New deployment > Web app
 *       Execute as: Me   |   Who has access: Anyone
 *  3. Salin URL /exec ke index.html (API_URL) atau lewat ikon Pengaturan.
 */

const CONFIG = {
  // ID spreadsheet. Kosongkan ('') jika script ini dibuat dari
  // Extensions > Apps Script di dalam spreadsheet-nya.
  SPREADSHEET_ID: '1pU2OqrlmYer5OWmUBW_C2ym1qzHLMNMjQ0Y3Nge7xZA',

  SHEET_PESERTA: 'INDUKSI AREA SPECIFIC',
  SHEET_PESERTA_MANUAL: '[STATIS] Data Manual',
  SHEET_TNA: 'TNA',
  SHEET_REALTIME: 'REAL TIME DATA',

  // Bebas akses: PIN dan password dinonaktifkan

  // false = baca tanggal bertipe "Date" apa adanya (7 Februari tetap 7 Februari).
  // true  = hanya untuk migrasi data lama Google Form yang hari/bulannya tertukar.
  SWAP_LEGACY_DATES: false
};

const PESERTA_FIELDS = [
  { key: 'timestamp', header: 'Timestamp_Submit',  alias: ['timestampsubmit', 'timestamp', 'waktusubmit'] },
  { key: 'nik',       header: 'ID_Karyawan',       alias: ['idkaryawan', 'nik', 'idpeserta'] },
  { key: 'nama',      header: 'Nama_Karyawan',     alias: ['namakaryawan', 'nama', 'namapeserta'] },
  { key: 'company',   header: 'Company',           alias: ['company', 'perusahaan'] },
  { key: 'trainer',   header: 'Nama_Trainer',      alias: ['namatrainer', 'trainer'] },
  { key: 'tanggal',   header: 'Tanggal_Training',  alias: ['tanggaltraining', 'tanggal', 'tanggalpelatihan'] },
  { key: 'pelatihan', header: 'Nama Pelatihan',    alias: ['namapelatihan', 'pelatihan', 'namatraining', 'modul'] },
  { key: 'sumber',    header: 'Sumber Data',       alias: ['sumberdata', 'sumber', 'source'] }
];

const TNA_FIELDS = [
  { key: 'id',          header: 'ID_TNA',                alias: ['idtna', 'id'] },
  { key: 'timestamp',   header: 'Timestamp',             alias: ['timestamp'] },
  { key: 'nik',         header: 'NIK',                   alias: ['nik', 'idkaryawan'] },
  { key: 'nama',        header: 'Nama_Karyawan',         alias: ['namakaryawan', 'nama'] },
  { key: 'dept',        header: 'Departemen',            alias: ['departemen', 'unitkerja'] },
  { key: 'jabatan',     header: 'Jabatan',               alias: ['jabatan', 'role'] },
  { key: 'level',       header: 'Level_Saat_Ini',        alias: ['levelsaatini', 'level'] },
  { key: 'target',      header: 'Level_Target',          alias: ['leveltarget', 'target'] },
  { key: 'gap',         header: 'Gap',                   alias: ['gap'] },
  { key: 'rekomendasi', header: 'Rekomendasi_Pelatihan', alias: ['rekomendasipelatihan', 'rekomendasi'] },
  { key: 'prioritas',   header: 'Prioritas',             alias: ['prioritas'] },
  { key: 'status',      header: 'Status',                alias: ['status'] },
  { key: 'metode',      header: 'Metode_Evaluasi',       alias: ['metodeevaluasi', 'metode'] },
  { key: 'format',      header: 'Format_Pelatihan',      alias: ['formatpelatihan', 'format'] },
  { key: 'estimasi',    header: 'Estimasi_Investasi',    alias: ['estimasiinvestasi', 'estimasi'] },
  { key: 'updated',     header: 'Diperbarui',            alias: ['diperbarui'] }
];

const REALTIME_FIELDS = [
  { key: 'idUjian',       header: 'ID_Ujian',               alias: ['idujian', 'id'] },
  { key: 'timestamp',     header: 'Timestamp_Submit',       alias: ['timestampsubmit', 'timestamp'] },
  { key: 'pin',           header: 'Kode_PIN',               alias: ['kodepin', 'pin'] },
  { key: 'batch',         header: 'Batch_Sesi',             alias: ['batchsesi', 'batch'] },
  { key: 'nik',           header: 'ID_Karyawan',            alias: ['idkaryawan', 'nik'] },
  { key: 'nama',          header: 'Nama_Karyawan',          alias: ['namakaryawan', 'nama'] },
  { key: 'idModul',       header: 'ID_Modul',               alias: ['idmodul'] },
  { key: 'modul',         header: 'Nama_Modul_Sertifikat',  alias: ['namamodulsertifikat', 'modul'] },
  { key: 'penyelenggara', header: 'Penyelenggara',          alias: ['penyelenggara'] },
  { key: 'terjawab',      header: 'Terjawab',               alias: ['terjawab'] },
  { key: 'benar',         header: 'Benar',                  alias: ['benar'] },
  { key: 'skor',          header: 'Skor_Akhir',             alias: ['skorakhir', 'skor'] },
  { key: 'status',        header: 'Status_Lulus',           alias: ['statuslulus', 'status'] },
  { key: 'sisaWaktu',     header: 'Sisa_Waktu',             alias: ['sisawaktu'] },
  { key: 'jawabanJson',   header: 'Jawaban_Peserta_JSON',   alias: ['jawabanpesertajson'] },
  { key: 'noSertifikat',  header: 'No_Sertifikat',         alias: ['nosertifikat', 'sertifikat'] },
  { key: 'tanggal',       header: 'Tanggal_Training',       alias: ['tanggaltraining', 'tanggal'] },
  { key: 'trainer',       header: 'Nama_Trainer',           alias: ['namatrainer', 'trainer'] },
  { key: 'specialist',    header: 'Specialist',             alias: ['specialist'] },
  { key: 'jenisTes',      header: 'Jenis_Tes',              alias: ['jenistes'] },
  { key: 'company',       header: 'Company',                alias: ['company', 'perusahaan'] }
];

const PRIORITAS = ['Tinggi', 'Sedang', 'Rutin'];
const STATUS = ['Tertunda', 'Disetujui', 'Ditolak'];

/* ============================================================
 *  Titik masuk Web App
 * ============================================================ */

function doGet() {
  return json_({
    ok: true,
    data: { service: 'Portal Pelatihan API', info: 'Endpoint ini menerima POST (JSON).' }
  });
}

function doPost(e) {
  let lock = null;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // Bebas akses: PIN dan password dinonaktifkan

    const isWrite = /\.(add|update|delete|status)$/.test(req.action || '');
    if (isWrite) {
      lock = LockService.getScriptLock();
      lock.waitLock(20000);
    }
    return json_({ ok: true, data: route_(req) });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err), code: err && err.code });
  } finally {
    if (lock) lock.releaseLock();
  }
}

function route_(req) {
  switch (req.action) {
    case 'ping':
      return { time: new Date().toISOString() };

    case 'bootstrap':
      return {
        peserta: readPeserta_().rows,
        tna: readTna_().rows,
        realtime: readRealtime_().rows,
        meta: {
          timezone: tz_(),
          sheetPeserta: CONFIG.SHEET_PESERTA,
          sheetPesertaManual: CONFIG.SHEET_PESERTA_MANUAL,
          sheetTna: CONFIG.SHEET_TNA,
          sheetRealtime: CONFIG.SHEET_REALTIME
        }
      };

    case 'realtime.list':  return { realtime: readRealtime_().rows };

    case 'peserta.add':    addPeserta_(req.data);    return { peserta: readPeserta_().rows };
    case 'peserta.update': updatePeserta_(req.data); return { peserta: readPeserta_().rows };
    case 'peserta.delete': deletePeserta_(req.data); return { peserta: readPeserta_().rows };

    case 'tna.add':    addTna_(req.data);    return { tna: readTna_().rows };
    case 'tna.update': updateTna_(req.data); return { tna: readTna_().rows };
    case 'tna.status': setTnaStatus_(req.data); return { tna: readTna_().rows };
    case 'tna.delete': deleteTna_(req.data); return { tna: readTna_().rows };

    default:
      fail_('Aksi tidak dikenal: ' + req.action);
  }
}

/* ============================================================
 *  Setup & diagnosa (jalankan manual dari editor Apps Script)
 * ============================================================ */

/** Jalankan sekali: meminta izin akses + membuat sheet TNA bila belum ada. */
function setup() {
  getSheet_(CONFIG.SHEET_PESERTA);
  getSheet_(CONFIG.SHEET_PESERTA_MANUAL);
  getTnaSheet_();
  Logger.log('OK. Sheet peserta, data manual & TNA siap. Lanjut: Deploy > New deployment > Web app.');
}

/** Cek bagaimana data peserta terbaca (lihat di View > Logs). */
function diagnosa() {
  const p = readPeserta_();
  const editableCount = p.rows.filter(function (r) { return r.editable; }).length;
  const bySource = {};
  p.rows.forEach(function (r) {
    const k = r.sumber || '(Kosong)';
    bySource[k] = (bySource[k] || 0) + 1;
  });
  Logger.log('Baris peserta terbaca : ' + p.rows.length + ' (manual: ' + editableCount + ', rumus: ' + (p.rows.length - editableCount) + ')');
  Logger.log('Rincian Sumber Data   : ' + JSON.stringify(bySource));
  Logger.log('Kolom terdeteksi      : ' + JSON.stringify(p.map));
  Logger.log('Contoh 3 baris        : ' + JSON.stringify(p.rows.slice(0, 3)));
  const m = readPesertaSheet_(CONFIG.SHEET_PESERTA_MANUAL, true);
  Logger.log('Baris manual terbaca  : ' + m.rows.length);
  const t = readTna_();
  Logger.log('Baris TNA terbaca     : ' + t.rows.length);
}

/* ============================================================
 *  Peserta
 * ============================================================ */

function readPesertaSheet_(sheetName, required, includeFp) {
  const sh = required ? getSheet_(sheetName) : ss_().getSheetByName(sheetName);
  if (!sh) return { exists: false, sh: null, map: {}, rows: [], lastCol: 0, lastRow: 0, lastUsedRow: 0 };

  const lastRow = sh.getLastRow();
  const lastCol = Math.min(Math.max(sh.getLastColumn(), 7), sh.getMaxColumns());
  if (lastRow < 1) return { exists: true, sh: sh, map: {}, rows: [], lastCol: lastCol, lastRow: lastRow, lastUsedRow: 0 };

  // Baca seluruh baris (termasuk hasil rumus) dalam 1 panggilan getValues()
  const data = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const head = data[0];
  const map = mapHeaders_(head, PESERTA_FIELDS);
  requireCols_(map, ['nama', 'tanggal'], sheetName);

  const tz = tz_();
  const fmtYmd = makeDateYmdFormatter_(tz);
  const iNik = map.nik, iNama = map.nama, iComp = map.company, iTr = map.trainer;
  const iTgl = map.tanggal, iPel = map.pelatihan, iSum = map.sumber;

  const str = function (val) { return val == null ? '' : String(val).trim(); };
  const rows = [];
  let lastUsedRow = 1;

  for (let i = 1; i < data.length; i++) {
    const v = data[i];
    if (hasAnyValue_(v)) lastUsedRow = i + 1;

    const nik = iNik >= 0 ? str(v[iNik]) : '';
    const nama = iNama >= 0 ? str(v[iNama]) : '';
    if (!nik && !nama) continue;

    const rawTgl = iTgl >= 0 ? v[iTgl] : '';
    const tgl = parseTanggal_(rawTgl, '', tz, fmtYmd);
    const rec = {
      row: i + 1,
      nik: nik,
      nama: nama,
      company: iComp >= 0 ? str(v[iComp]) : '',
      trainer: iTr >= 0 ? str(v[iTr]) : '',
      tanggal: tgl,
      pelatihan: iPel >= 0 ? str(v[iPel]) : '',
      sumber: iSum >= 0 ? str(v[iSum]) : ''
    };
    if (!tgl) {
      rec.tanggalRaw = rawTgl instanceof Date ? fmtDateDmy_(rawTgl, fmtYmd) : str(rawTgl);
    }
    if (includeFp) {
      rec.fp = fingerprintVals_(v, map, tz, fmtYmd);
    }
    rows.push(rec);
  }
  return { exists: true, sh: sh, map: map, rows: rows, lastCol: lastCol, lastRow: lastRow, lastUsedRow: lastUsedRow };
}

function readPeserta_() {
  const sameSheet = CONFIG.SHEET_PESERTA === CONFIG.SHEET_PESERTA_MANUAL;
  const ctx = readPesertaSheet_(CONFIG.SHEET_PESERTA, true, sameSheet);
  if (sameSheet) {
    ctx.rows.forEach(function (rec) {
      rec.editable = true;
      rec.fp = 'M:' + rec.row + ':' + rec.fp;
    });
    return ctx;
  }

  const manual = readPesertaSheet_(CONFIG.SHEET_PESERTA_MANUAL, false, true);
  const byKey = {};
  if (manual.exists) {
    manual.rows.forEach(function (m) {
      const k = pesertaMatchKey_(m);
      if (!byKey[k]) byKey[k] = [];
      byKey[k].push({ row: m.row, fp: m.fp });
    });
  }

  const hasSumberCol = ctx.map.sumber >= 0;
  ctx.rows.forEach(function (rec) {
    // Jika kolom Sumber Data ada dan isinya bukan "Data Manual", langsung tandai read-only
    if (hasSumberCol && rec.sumber && norm_(rec.sumber) !== 'datamanual') {
      rec.editable = false;
      return;
    }
    const k = pesertaMatchKey_(rec);
    const queue = byKey[k];
    if (queue && queue.length) {
      const hit = queue.shift();
      rec.editable = true;
      rec.fp = 'M:' + hit.row + ':' + hit.fp;
    } else {
      rec.editable = false;
    }
  });
  return ctx;
}

function hasAnyValue_(row) {
  for (let i = 0; i < row.length; i++) {
    if (row[i] !== '' && row[i] != null && String(row[i]).trim() !== '') return true;
  }
  return false;
}

function pesertaMatchKey_(rec) {
  const n = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); };
  return [rec.nik, rec.nama, rec.company, rec.trainer, rec.tanggal || rec.tanggalRaw || '', rec.pelatihan]
    .map(n)
    .join('|');
}

function fingerprintVals_(v, map, tz, fmtYmd) {
  const fmt = fmtYmd || makeDateYmdFormatter_(tz);
  return ['nik', 'nama', 'company', 'trainer', 'tanggal', 'pelatihan']
    .map(function (k) {
      if (map[k] < 0) return '';
      const val = v[map[k]];
      if (val instanceof Date) return fmt(val);
      return String(val == null ? '' : val).trim();
    })
    .join('|');
}

function addPeserta_(p) {
  const clean = validatePeserta_(p);
  const ctx = readPesertaSheet_(CONFIG.SHEET_PESERTA_MANUAL, true, false);
  if (!ctx.lastRow) fail_('Header sheet "' + CONFIG.SHEET_PESERTA_MANUAL + '" (baris 1) tidak ditemukan.');
  const sh = ctx.sh, map = ctx.map;
  const width = Math.max(ctx.lastCol, maxIdx_(map) + 1);
  const row = new Array(width).fill('');

  if (map.timestamp >= 0) row[map.timestamp] = new Date();
  put_(row, map, 'nik', clean.nik);
  put_(row, map, 'nama', clean.nama);
  put_(row, map, 'company', clean.company);
  put_(row, map, 'trainer', clean.trainer);
  put_(row, map, 'tanggal', isoToDmy_(clean.tanggal));
  put_(row, map, 'pelatihan', clean.pelatihan);

  const target = Math.max(ctx.lastUsedRow, 1) + 1;
  const range = sh.getRange(target, 1, 1, width);
  range.setNumberFormats([textFormats_(width, map, ['nik', 'nama', 'company', 'trainer', 'tanggal', 'pelatihan'], map.timestamp, 'yyyy-mm-dd hh:mm:ss')]);
  range.setValues([row]);
  SpreadsheetApp.flush();
}

function updatePeserta_(p) {
  const clean = validatePeserta_(p);
  const ctx = readPesertaSheet_(CONFIG.SHEET_PESERTA_MANUAL, true, true);
  const sh = ctx.sh, map = ctx.map;
  const rowNo = checkManualRow_(p, ctx);
  const width = Math.max(ctx.lastCol, maxIdx_(map) + 1);

  const range = sh.getRange(rowNo, 1, 1, width);
  const row = range.getValues()[0];
  put_(row, map, 'nik', clean.nik);
  put_(row, map, 'nama', clean.nama);
  put_(row, map, 'company', clean.company);
  put_(row, map, 'trainer', clean.trainer);
  put_(row, map, 'tanggal', isoToDmy_(clean.tanggal));
  put_(row, map, 'pelatihan', clean.pelatihan);

  const fmts = range.getNumberFormats()[0];
  ['nik', 'nama', 'company', 'trainer', 'tanggal', 'pelatihan'].forEach(function (k) {
    if (map[k] >= 0) fmts[map[k]] = '@';
  });
  range.setNumberFormats([fmts]);
  range.setValues([row]);
  SpreadsheetApp.flush();
}

function deletePeserta_(p) {
  const ctx = readPesertaSheet_(CONFIG.SHEET_PESERTA_MANUAL, true, true);
  const rowNo = checkManualRow_(p, ctx);
  ctx.sh.deleteRow(rowNo);
  SpreadsheetApp.flush();
}

function validatePeserta_(p) {
  p = p || {};
  const out = {
    nik: clean_(p.nik),
    nama: clean_(p.nama),
    company: clean_(p.company),
    trainer: clean_(p.trainer),
    tanggal: clean_(p.tanggal),
    pelatihan: clean_(p.pelatihan)
  };
  if (!out.nama) fail_('Nama karyawan wajib diisi.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.tanggal) || isNaN(new Date(out.tanggal + 'T00:00:00Z'))) {
    fail_('Tanggal training tidak valid.');
  }
  return out;
}

/** Pastikan baris manual yang mau diubah/dihapus berasal dari [STATIS] Data Manual dan belum berubah. */
function checkManualRow_(p, ctx) {
  const fp = String((p && p.fp) || '');
  if (!fp || fp.indexOf('M:') !== 0) {
    fail_('Data ini berasal dari hasil rumus (bukan dari sheet "' + CONFIG.SHEET_PESERTA_MANUAL + '") sehingga tidak dapat diubah atau dihapus lewat portal.');
  }
  const m = fp.match(/^M:(\d+):([\s\S]*)$/);
  if (!m) fail_('Penanda baris tidak valid. Muat ulang data.', 'STALE');
  const rowNo = Number(m[1]);
  const expectedFp = m[2];
  if (!rowNo || rowNo < 2 || rowNo > ctx.lastRow) fail_('Baris tidak ditemukan di "' + CONFIG.SHEET_PESERTA_MANUAL + '". Muat ulang data.', 'STALE');
  const found = ctx.rows.filter(function (r) { return r.row === rowNo; })[0];
  if (!found || found.fp !== expectedFp) {
    fail_('Data di spreadsheet sudah berubah. Muat ulang lalu coba lagi.', 'STALE');
  }
  return rowNo;
}

/* ============================================================
 *  TNA
 * ============================================================ */

function getTnaSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(CONFIG.SHEET_TNA);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_TNA);
    const headers = TNA_FIELDS.map(function (f) { return f.header; });
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground('#f1f5f9');
    sh.setFrozenRows(1);
  }
  return sh;
}

function readTna_() {
  const sh = getTnaSheet_();
  const lastRow = sh.getLastRow();
  const lastCol = Math.max(sh.getLastColumn(), 1);
  if (lastRow < 2) return { sh: sh, map: {}, rows: [], lastCol: lastCol, lastRow: lastRow };

  // Optimasi: baca semua baris sekaligus dalam 1 panggilan getValues()
  const data = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const head = data[0];
  const map = mapHeaders_(head, TNA_FIELDS);
  requireCols_(map, ['id', 'nik', 'nama'], CONFIG.SHEET_TNA);

  const tz = tz_();
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const v = data[i];
    const g = function (k) { return map[k] >= 0 ? v[map[k]] : ''; };
    const id = String(g('id') || '').trim();
    if (!id) continue;
    rows.push({
      row: i + 1,
      id: id,
      timestamp: formatStamp_(g('timestamp'), '', tz),
      nik: String(g('nik') || '').trim(),
      nama: String(g('nama') || '').trim(),
      dept: String(g('dept') || '').trim(),
      jabatan: String(g('jabatan') || '').trim(),
      level: toNum_(g('level')),
      target: toNum_(g('target')),
      gap: toNum_(g('gap')),
      rekomendasi: String(g('rekomendasi') || '').trim(),
      prioritas: String(g('prioritas') || '').trim() || 'Sedang',
      status: String(g('status') || '').trim() || 'Tertunda',
      metode: String(g('metode') || '').trim(),
      format: String(g('format') || '').trim(),
      estimasi: toNum_(g('estimasi')),
      updated: formatStamp_(g('updated'), '', tz)
    });
  }
  return { sh: sh, map: map, rows: rows, lastCol: lastCol, lastRow: lastRow };
}

function addTna_(p) {
  const c = validateTna_(p);
  const ctx = readTna_();
  const width = Math.max(ctx.lastCol, maxIdx_(ctx.map) + 1);
  const row = new Array(width).fill('');
  const now = new Date();

  put_(row, ctx.map, 'id', 'TNA-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase());
  put_(row, ctx.map, 'timestamp', now);
  fillTna_(row, ctx.map, c);
  put_(row, ctx.map, 'updated', now);

  const target = Math.max(ctx.sh.getLastRow(), 1) + 1;
  const range = ctx.sh.getRange(target, 1, 1, width);
  range.setNumberFormats([textFormats_(width, ctx.map, ['nik', 'nama', 'dept', 'jabatan', 'rekomendasi', 'prioritas', 'status', 'metode', 'format'], ctx.map.timestamp, 'yyyy-mm-dd hh:mm:ss', ctx.map.updated)]);
  range.setValues([row]);
}

function updateTna_(p) {
  const c = validateTna_(p);
  const ctx = readTna_();
  const rec = ctx.rows.filter(function (r) { return r.id === String(p.id || ''); })[0];
  if (!rec) fail_('Data TNA tidak ditemukan. Muat ulang data.', 'STALE');

  const range = ctx.sh.getRange(rec.row, 1, 1, ctx.lastCol);
  const row = range.getValues()[0];
  fillTna_(row, ctx.map, c);
  put_(row, ctx.map, 'updated', new Date());
  range.setValues([row]);
}

function setTnaStatus_(p) {
  const status = clean_(p && p.status);
  if (STATUS.indexOf(status) < 0) fail_('Status tidak valid.');
  const ctx = readTna_();
  const rec = ctx.rows.filter(function (r) { return r.id === String(p.id || ''); })[0];
  if (!rec) fail_('Data TNA tidak ditemukan. Muat ulang data.', 'STALE');
  ctx.sh.getRange(rec.row, ctx.map.status + 1).setValue(status);
  if (ctx.map.updated >= 0) ctx.sh.getRange(rec.row, ctx.map.updated + 1).setValue(new Date());
}

function deleteTna_(p) {
  const ctx = readTna_();
  const rec = ctx.rows.filter(function (r) { return r.id === String(p && p.id || ''); })[0];
  if (!rec) fail_('Data TNA tidak ditemukan. Muat ulang data.', 'STALE');
  ctx.sh.deleteRow(rec.row);
}

function validateTna_(p) {
  p = p || {};
  const c = {
    nik: clean_(p.nik),
    nama: clean_(p.nama),
    dept: clean_(p.dept),
    jabatan: clean_(p.jabatan),
    level: Math.round(Number(p.level)),
    target: Math.round(Number(p.target)),
    rekomendasi: clean_(p.rekomendasi),
    prioritas: clean_(p.prioritas) || 'Sedang',
    status: clean_(p.status) || 'Tertunda',
    metode: clean_(p.metode),
    format: clean_(p.format),
    estimasi: Math.max(0, Number(p.estimasi) || 0)
  };
  if (!c.nik) fail_('NIK / ID karyawan wajib diisi.');
  if (!c.nama) fail_('Nama karyawan wajib diisi.');
  if (!c.rekomendasi) fail_('Rekomendasi pelatihan wajib diisi.');
  if (!(c.level >= 1 && c.level <= 5)) fail_('Level saat ini harus 1 sampai 5.');
  if (!(c.target >= 1 && c.target <= 5)) fail_('Level target harus 1 sampai 5.');
  if (PRIORITAS.indexOf(c.prioritas) < 0) fail_('Prioritas tidak valid.');
  if (STATUS.indexOf(c.status) < 0) fail_('Status tidak valid.');
  c.gap = Math.min(0, c.level - c.target);
  return c;
}

function fillTna_(row, map, c) {
  ['nik', 'nama', 'dept', 'jabatan', 'level', 'target', 'gap', 'rekomendasi',
   'prioritas', 'status', 'metode', 'format', 'estimasi'].forEach(function (k) {
    put_(row, map, k, c[k]);
  });
}

/* ============================================================
 *  Real Time Data
 * ============================================================ */

function readRealtime_() {
  const ss = ss_();
  const sh = ss.getSheetByName(CONFIG.SHEET_REALTIME);
  if (!sh) return { rows: [] };
  const lastRow = sh.getLastRow();
  const lastCol = Math.max(sh.getLastColumn(), 1);
  if (lastRow < 2) return { rows: [] };

  const data = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const head = data[0];
  const map = mapHeaders_(head, REALTIME_FIELDS);

  const tz = tz_();
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const v = data[i];
    const text = function (k) { return map[k] >= 0 ? String(v[map[k]] == null ? '' : v[map[k]]).trim() : ''; };
    if (!text('idUjian') && !text('nama') && !text('nik')) continue;

    const rawTgl = map.tanggal >= 0 ? v[map.tanggal] : '';
    const tgl = parseTanggal_(rawTgl, '', tz);

    const rawTs = map.timestamp >= 0 ? v[map.timestamp] : '';
    let tsStr = '';
    if (rawTs instanceof Date) {
      tsStr = Utilities.formatDate(rawTs, tz, 'yyyy-MM-dd HH:mm:ss');
    } else {
      tsStr = String(rawTs == null ? '' : rawTs).trim();
    }

    rows.push({
      idUjian: text('idUjian'),
      timestamp: tsStr,
      pin: text('pin'),
      batch: text('batch'),
      nik: text('nik'),
      nama: text('nama'),
      idModul: text('idModul'),
      modul: text('modul'),
      penyelenggara: text('penyelenggara'),
      terjawab: text('terjawab'),
      benar: text('benar'),
      skor: text('skor'),
      status: text('status'),
      sisaWaktu: text('sisaWaktu'),
      jawabanJson: text('jawabanJson'),
      noSertifikat: text('noSertifikat'),
      tanggal: tgl,
      tanggalRaw: tgl ? '' : (rawTgl instanceof Date ? Utilities.formatDate(rawTgl, tz, 'dd/MM/yyyy') : String(rawTgl == null ? '' : rawTgl).trim()),
      trainer: text('trainer'),
      specialist: text('specialist'),
      jenisTes: text('jenisTes'),
      company: text('company'),
      row: i + 1
    });
  }
  return { rows: rows };
}

/* ============================================================
 *  Utilitas
 * ============================================================ */

let _cachedSS = null;
function ss_() {
  if (!_cachedSS) {
    _cachedSS = CONFIG.SPREADSHEET_ID
      ? SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID)
      : SpreadsheetApp.getActiveSpreadsheet();
  }
  return _cachedSS;
}

let _cachedTz = null;
function tz_() {
  if (!_cachedTz) {
    _cachedTz = ss_().getSpreadsheetTimeZone() || 'Asia/Makassar';
  }
  return _cachedTz;
}

function getSheet_(name) {
  const ss = ss_();
  const sh = ss.getSheetByName(name);
  if (!sh) {
    const names = ss.getSheets().map(function (s) { return '"' + s.getName() + '"'; }).join(', ');
    fail_('Sheet "' + name + '" tidak ditemukan. Sheet yang ada: ' + names +
          '. Ubah CONFIG.SHEET_PESERTA di Code.gs.');
  }
  return sh;
}

function checkPin_(pin) {
  // Dinonaktifkan: Akses bebas tanpa PIN atau password.
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(msg, code) {
  const e = new Error(msg);
  if (code) e.code = code;
  throw e;
}

function norm_(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }

function mapHeaders_(head, fields) {
  const normHead = head.map(norm_);
  const map = {};
  fields.forEach(function (f) {
    map[f.key] = -1;
    for (let i = 0; i < normHead.length; i++) {
      if (f.alias.indexOf(normHead[i]) >= 0) { map[f.key] = i; break; }
    }
  });
  return map;
}

function requireCols_(map, keys, sheetName) {
  const missing = keys.filter(function (k) { return map[k] < 0; });
  if (missing.length) {
    fail_('Kolom ' + missing.join(', ') + ' tidak ditemukan di header sheet "' + sheetName + '" (baris 1).');
  }
}

function maxIdx_(map) {
  let m = -1;
  Object.keys(map).forEach(function (k) { if (map[k] > m) m = map[k]; });
  return m;
}

function put_(row, map, key, value) { if (map[key] >= 0) row[map[key]] = value; }

function clean_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 200); }

function toNum_(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

/** Format angka sel: '@' (teks) untuk kolom teks, format tanggal-waktu untuk kolom waktu. */
function textFormats_(width, map, textKeys, stampIdx, stampFmt, stampIdx2) {
  const f = new Array(width).fill('General');
  textKeys.forEach(function (k) { if (map[k] >= 0) f[map[k]] = '@'; });
  if (stampIdx >= 0) f[stampIdx] = stampFmt;
  if (stampIdx2 >= 0) f[stampIdx2] = stampFmt;
  return f;
}

function isoToDmy_(iso) {
  const p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function formatStamp_(v, display, tz) {
  if (v instanceof Date) {
    return isNaN(v) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm');
  }
  return String(v == null ? '' : v).trim();
}

function makeDateYmdFormatter_(tz) {
  let dtf = null;
  try {
    if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
      dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    }
  } catch (e) { dtf = null; }

  return function (d) {
    if (!(d instanceof Date) || isNaN(d)) return '';
    if (dtf) {
      try {
        const parts = dtf.formatToParts(d);
        let y = '', m = '', day = '';
        for (let i = 0; i < parts.length; i++) {
          if (parts[i].type === 'year') y = parts[i].value;
          else if (parts[i].type === 'month') m = parts[i].value;
          else if (parts[i].type === 'day') day = parts[i].value;
        }
        if (y && m && day) return y + '-' + m + '-' + day;
      } catch (e) { /* fallback ke Utilities.formatDate */ }
    }
    return Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  };
}

function fmtDateDmy_(d, fmtYmd) {
  const ymd = fmtYmd(d);
  return ymd ? isoToDmy_(ymd) : '';
}

/**
 * Ubah isi sel Tanggal_Training menjadi 'yyyy-MM-dd' (atau '' bila tak terbaca).
 *  - Teks dd/MM/yyyy         -> hari = bagian ke-1, bulan = bagian ke-2 (7 Feb tidak tertukar jadi 2 Jul)
 *  - Teks yyyy-MM-dd         -> dibaca apa adanya
 *  - Sel bertipe tanggal     -> dibaca apa adanya (kecuali SWAP_LEGACY_DATES: true)
 */
function parseTanggal_(v, display, tz, fmtYmd) {
  const pad = function (n) { return ('0' + n).slice(-2); };
  const validYmd = function (y, m, d) {
    if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return '';
    return y + '-' + pad(m) + '-' + pad(d);
  };

  if (v instanceof Date) {
    if (isNaN(v)) return '';
    const ymdStr = fmtYmd ? fmtYmd(v) : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    const parts = ymdStr.split('-');
    let y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
    if (CONFIG.SWAP_LEGACY_DATES && d <= 12) { const t = m; m = d; d = t; }
    return validYmd(y, m, d);
  }

  const s = String(v == null ? '' : v).trim();
  if (!s) return '';

  // Format dd/MM/yyyy, dd-MM-yyyy, dd.MM.yyyy (opsional disertai jam)
  let m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:\s+.*)?$/);
  if (m) {
    return validYmd(Number(m[3]), Number(m[2]), Number(m[1]));
  }

  // Format ISO yyyy-MM-dd atau yyyy/MM/dd
  m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  }
  return '';
}
