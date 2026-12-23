// Запись изменений приложения «Мои дела» в Google Таблицу (Apps Script).
// Листы: All (дела), Notes (блокнот), Vacations (отпуска).
//
// Как подключить:
// 1. Откройте https://script.google.com → «Новый проект».
// 2. Удалите код и вставьте этот файл целиком.
// 3. «Развернуть» → «Новое развёртывание»:
//    - Тип: Веб-приложение
//    - Запуск от имени: Я
//    - У кого есть доступ: Все
//    Нажмите «Развернуть» и разрешите доступ (если Google предупредит —
//    «Дополнительные настройки» → «Перейти на страницу … (небезопасно)»).
// 4. Скопируйте URL вида https://script.google.com/macros/s/.../exec
// 5. В приложении «Мои дела»: Настройки → «URL для записи (Apps Script, /exec)»,
//    нажмите «Проверить запись» — должно быть «Запись в таблицу настроена».
//
// Скрипт запускается от имени владельца и может писать в таблицу, даже если
// она не является «таблицей этого скрипта» (проект отдельный, доступ через openById).

var SHEET_ID = "1hXRZGjlVuXNvJiGWJBRxPyXjoZX4fsCU";
var CONFIG = {
  All: {
    name: "All",
    idCol: 7,
    legacyFields: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела"],
    fields: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Напоминание", "НапоминаниеОтправлено", "Дата"],
    header: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Идентификатор", "Напоминание", "НапоминаниеОтправлено", "Дата", "Для1С", "ДляPWA", "Версия"]
  },
  Notes: {
    name: "Notes",
    idCol: 3,
    fields: ["Период", "ТекстЗаписи"],
    header: ["Период", "ТекстЗаписи", "Идентификатор", "Для1С", "ДляPWA", "Версия"]
  },
  Vacations: {
    name: "Vacations",
    idCol: 7,
    fields: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий"],
    header: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий", "Идентификатор", "Для1С", "ДляPWA", "Версия"]
  },
  Expenses: {
    name: "Expenses",
    spreadsheetId: "15vWzQ2HtsjbAQ5imgv2Hyaz82PB6IvSo",
    sheetGid: 874651627,
    idCol: 6,
    expenses: true
  },
  Buy: {
    name: "Buy",
    spreadsheetId: "1N6maU51Dt24FokoyJYFBDNtHFCS2_iB7",
    sheetGid: 738684742,
    buy: true
  },
  Dictionaries: {
    name: "Dictionaries",
    dicts: true
  },
  DeletedMain: {
    name: "Deleted",
    spreadsheetId: SHEET_ID,
    exportOnly: true
  },
  DeletedExpenses: {
    name: "Deleted",
    spreadsheetId: "15vWzQ2HtsjbAQ5imgv2Hyaz82PB6IvSo",
    exportOnly: true
  },
  DeletedBuy: {
    name: "Deleted",
    spreadsheetId: "1N6maU51Dt24FokoyJYFBDNtHFCS2_iB7",
    exportOnly: true
  }
};

function jsonOut(obj, callback) {
  var cb = String(callback || "").trim();
  if (/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(cb)) {
    return ContentService.createTextOutput(cb + "(" + JSON.stringify(obj) + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var cb = e && e.parameter && e.parameter.callback;
  try {
    var p = (e && e.parameter) || {};
    if (p.action === "changes") {
      return jsonOut(handleChanges(p), cb);
    }
    if (p.action === "changesAll") {
      return jsonOut(handleAllChanges(), cb);
    }
    if (p.ping) {
      var ss = SpreadsheetApp.openById(SHEET_ID);
      var sh = ss.getSheetByName("All");
      return jsonOut({ ok: true, rows: sh ? Math.max(0, sh.getLastRow()) : 0 }, cb);
    }
    return handleParams(p);
  } catch (err) {
    return jsonOut({ ok: false, error: String((err && err.message) || err) }, cb);
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "";
    var payload = null;
    try { payload = JSON.parse(raw); } catch (er) {}
    if (!payload && e && e.parameter && e.parameter.payload) {
      try { payload = JSON.parse(e.parameter.payload); } catch (er2) {}
    }
    return handlePayload(payload);
  } catch (err) {
    return jsonOut({ ok: false, error: String((err && err.message) || err) });
  }
}

function handleParams(p) {
  if (!p || !p.payload) return jsonOut({ ok: false, error: "bad request" });
  var payload = null;
  try { payload = JSON.parse(p.payload); } catch (er) {}
  return handlePayload(payload);
}

function nowVer() { return String(Math.round(Date.now()) + 62135596800000); }
function svcCols(layout) { return { f1: layout.col["Для1С"], f2: layout.col["ДляPWA"], ver: layout.col["Версия"] }; }
function forceTextRange(rng) {
  try { rng.setNumberFormat("@"); } catch (e) {}
  return rng;
}
function setTextCell(sh, row, col, val) {
  forceTextRange(sh.getRange(row, col)).setValue(val === null || val === undefined ? "" : String(val));
}
function setTextRow(sh, row, vals) {
  var rng = forceTextRange(sh.getRange(row, 1, 1, vals.length));
  rng.setValues([vals]);
}
function appendTextRows(sh, startRow, rows) {
  if (!rows || !rows.length) return;
  var rng = forceTextRange(sh.getRange(startRow, 1, rows.length, rows[0].length));
  rng.setValues(rows);
}
function numText(v) {
  if (v === null || v === undefined || v === "") return "";
  var s = String(v).trim().replace(/\u00a0/g, "").replace(/\s+/g, "").replace(",", ".");
  var n = Number(s);
  if (!isFinite(n)) return String(v).trim();
  if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
  return String(Math.round(n * 100) / 100);
}
function textDigits(v) {
  var s = String(v === null || v === undefined ? "" : v).trim();
  if (!s) return "";
  var n = Number(s.replace(/\s+/g, "").replace(",", "."));
  if (isFinite(n) && /^[+-]?[0-9\s,.]+$/.test(s)) return String(Math.round(n));
  return s;
}
function setSvc(arr, layout, f1, f2, ver) {
  var c = svcCols(layout);
  if (c.f1) arr[c.f1 - 1] = f1 ? "1" : "0";
  if (c.f2) arr[c.f2 - 1] = f2 ? "1" : "0";
  if (c.ver) arr[c.ver - 1] = ver || nowVer();
}
function writeSvcRow(sh, row, layout, f1, f2, ver) {
  var c = svcCols(layout);
  if (c.f1) setTextCell(sh, row, c.f1, f1 ? "1" : "0");
  if (c.f2) setTextCell(sh, row, c.f2, f2 ? "1" : "0");
  if (c.ver) setTextCell(sh, row, c.ver, ver || nowVer());
}
function sheetCellText(v, tz) {
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, tz || "GMT+3", "dd.MM.yyyy HH:mm:ss");
  if (v === null || v === undefined) return "";
  return String(v);
}
function findCfgSheet(ss, cfg) {
  var sh = null;
  if (cfg.sheetGid) {
    var all = ss.getSheets();
    for (var i = 0; i < all.length; i++) if (all[i].getSheetId() === cfg.sheetGid) { sh = all[i]; break; }
  }
  if (!sh) sh = ss.getSheetByName(cfg.name);
  return sh;
}
function sheetHasServiceCols(sh) {
  if (!sh || sh.getLastRow() < 1 || sh.getLastColumn() < 1) return false;
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function(x) { return String(x || "").trim(); });
  return head.indexOf("Для1С") >= 0 && head.indexOf("ДляPWA") >= 0 && head.indexOf("Версия") >= 0;
}
function readChangedRows(sh, tz) {
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow < 1 || lastCol < 1) return { header: [], rows: [] };
  var vals = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var header = vals[0].map(function(x) { return sheetCellText(x, tz); });
  var iP = header.indexOf("ДляPWA"), i1 = header.indexOf("Для1С"), iId = header.indexOf("Идентификатор");
  if (iP < 0 || iId < 0) return { header: header, rows: [] };
  var rows = [];
  for (var r = 1; r < vals.length; r++) {
    if (String(vals[r][iP] || "").trim() !== "1") continue;
    if (i1 >= 0 && String(vals[r][i1] || "").trim() === "1") continue;
    var arr = vals[r].map(function(x) { return sheetCellText(x, tz); });
    if (!String(arr[iId] || "").trim()) continue;
    rows.push(arr);
  }
  return { header: header, rows: rows };
}
function readDeletedChanges(ss, tz, kind) {
  var dsh = ss.getSheetByName("Deleted");
  if (!dsh || dsh.getLastRow() < 2 || dsh.getLastColumn() < 1) return { ids: [], versions: {} };
  var vals = dsh.getRange(1, 1, dsh.getLastRow(), dsh.getLastColumn()).getValues();
  var head = vals[0].map(function(x) { return sheetCellText(x, tz); });
  var iP = head.indexOf("ДляPWA"), i1 = head.indexOf("Для1С"), iId = head.indexOf("Идентификатор"), iList = head.indexOf("Лист"), iVer = head.indexOf("Версия");
  if (iP < 0 || iId < 0) return { ids: [], versions: {} };
  var out = [], versions = {}, seen = {};
  for (var r = 1; r < vals.length; r++) {
    if (String(vals[r][iP] || "").trim() !== "1") continue;
    if (i1 >= 0 && String(vals[r][i1] || "").trim() === "1") continue;
    if (kind && iList >= 0 && String(vals[r][iList] || "").trim().toLowerCase() !== String(kind).trim().toLowerCase()) continue;
    var id = String(vals[r][iId] || "").trim(); if (!id) continue;
    if (!seen[id]) { seen[id] = 1; out.push(id); }
    if (iVer >= 0) versions[id] = String(sheetCellText(vals[r][iVer], tz) || "").trim();
  }
  return { ids: out, versions: versions };
}
function handleChanges(p) {
  var kind = String((p && p.sheet) || "All");
  var cfg = CONFIG[kind];
  if (!cfg || cfg.dicts) return { ok: false, error: "unknown sheet " + kind };
  var ss = SpreadsheetApp.openById(cfg.spreadsheetId || SHEET_ID);
  var sh = findCfgSheet(ss, cfg);
  if (!sh) return { ok: false, error: "no sheet " + cfg.name };
  if (!sheetHasServiceCols(sh)) return { ok: true, sheet: kind, serviceReady: false, header: [], rows: [], deleted: [] };
  var tz = ss.getSpreadsheetTimeZone() || "GMT+3";
  var read = readChangedRows(sh, tz);
  var main = kind === "All" || kind === "Notes" || kind === "Vacations";
  var deleted = readDeletedChanges(ss, tz, main ? kind : "");
  return { ok: true, sheet: kind, serviceReady: true, header: read.header, rows: read.rows, deleted: deleted.ids, deletedVersions: deleted.versions };
}
function handleAllChanges() {
  var kinds = ["All", "Notes", "Vacations", "Expenses", "Buy"];
  var out = { ok: true, sheets: {} };
  for (var i = 0; i < kinds.length; i++) {
    var kind = kinds[i];
    try { out.sheets[kind] = handleChanges({ sheet: kind }); }
    catch (e) { out.sheets[kind] = { ok: false, error: String((e && e.message) || e) }; }
  }
  return out;
}
function ensureAllHeaders() {
  ["All", "Notes", "Vacations"].forEach(function(k) {
    var cfg = CONFIG[k]; var ss = SpreadsheetApp.openById(cfg.spreadsheetId || SHEET_ID);
    var sh = ss.getSheetByName(cfg.name); if (sh) ensureHeaderCols(sh, cfg.header);
    ensureDeletedSheet(ss, MAIN_DELETED_HEADER);
  });
  ["Expenses", "Buy"].forEach(function(k) {
    var cfg = CONFIG[k]; var ss = SpreadsheetApp.openById(cfg.spreadsheetId || SHEET_ID);
    var sh = null; if (cfg.sheetGid) { var all = ss.getSheets(); for (var i=0;i<all.length;i++) if (all[i].getSheetId() === cfg.sheetGid) { sh = all[i]; break; } }
    if (!sh) sh = ss.getSheetByName(cfg.name);
    if (sh) ensureHeaderCols(sh, cfg.expenses ? EXP_HEADER : BUY_HEADER);
    ensureDeletedSheet(ss, cfg.expenses ? EXP_DELETED_HEADER : BUY_DELETED_HEADER);
  });
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, ensured: true });
}
function pendingSyncIds(sh, cfg, ids) {
  var wanted = {};
  (ids || []).forEach(function(id) { id = String(id || "").trim(); if (id) wanted[id] = 1; });
  var layout = ensureHeaderCols(sh, cfg.expenses ? EXP_HEADER : (cfg.buy ? BUY_HEADER : cfg.header));
  var c1 = layout.col["Для1С"], c2 = layout.col["ДляPWA"], idCol = layout.col["Идентификатор"];
  if (!c1 || !c2 || !idCol) return [];
  var last = sh.getLastRow(); if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues(), blocked = {};
  for (var r = 0; r < vals.length; r++) {
    var id = String(vals[r][idCol - 1] || "").trim();
    if (!wanted[id]) continue;
    if (String(vals[r][c1 - 1] || "").trim() === "1" || String(vals[r][c2 - 1] || "").trim() === "1") blocked[id] = 1;
  }
  return Object.keys(blocked);
}
function rejectPendingSync(sh, cfg, ids) {
  var blocked = pendingSyncIds(sh, cfg, ids);
  return blocked.length ? jsonOut({ ok: false, error: "pending changes must be acknowledged before overwrite", ids: blocked }) : null;
}
function pendingSyncIdsForOtherSide(ss, sh, cfg, ids, flagName) {
  var wanted = {};
  (ids || []).forEach(function(id) { id = String(id || "").trim(); if (id) wanted[id] = 1; });
  var layout = ensureHeaderCols(sh, cfg.expenses ? EXP_HEADER : (cfg.buy ? BUY_HEADER : cfg.header));
  var flagCol = layout.col[flagName], idCol = layout.col["Идентификатор"];
  if (!flagCol || !idCol) return [];
  var last = sh.getLastRow(), blocked = {};
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
    for (var r = 0; r < vals.length; r++) {
      var id = String(vals[r][idCol - 1] || "").trim();
      if (wanted[id] && String(vals[r][flagCol - 1] || "").trim() === "1") blocked[id] = 1;
    }
  }
  var dsh = ss.getSheetByName("Deleted");
  if (dsh && dsh.getLastRow() >= 2) {
    var data = dsh.getDataRange().getValues(), head = data[0].map(function(v) { return String(v || "").trim(); });
    var dId = head.indexOf("Идентификатор"), dFlag = head.indexOf(flagName), dList = head.indexOf("Лист");
    for (var i = 1; dId >= 0 && dFlag >= 0 && i < data.length; i++) {
      var did = String(data[i][dId] || "").trim();
      if (!wanted[did] || String(data[i][dFlag] || "").trim() !== "1") continue;
      if (dList >= 0 && cfg.name && String(data[i][dList] || "").trim().toLowerCase() !== cfg.name.toLowerCase()) continue;
      blocked[did] = 1;
    }
  }
  return Object.keys(blocked);
}
function handleAck(ss, sh, cfg, payload) {
  var layout = cfg.dicts ? null : ensureHeaderCols(sh, cfg.expenses ? EXP_HEADER : (cfg.buy ? BUY_HEADER : cfg.header));
  if (!layout) return jsonOut({ ok: false, error: "no layout" });
  var c2 = layout.col["ДляPWA"];
  var idCol = layout.col["Идентификатор"];
  if (!c2 || !idCol) return jsonOut({ ok: false, error: "no service cols" });
  var ids = normalizeIds(payload.ids || []);
  var versions = payload.versions || {};
  var deletedIds = normalizeIds(payload.deletedIds || []);
  var deletedVersions = payload.deletedVersions || {};
  var updated = 0;
  if (ids.length) {
    var wanted = {};
    ids.forEach(function(s) { wanted[s] = 1; });
    var last = sh.getLastRow(), lastCol = sh.getLastColumn();
    if (last >= 1) {
      var vals = sh.getRange(1, 1, last, lastCol).getValues();
      var head = vals[0].map(function(x) { return String(x || "").trim(); });
      var iId = head.indexOf("Идентификатор"), iP = head.indexOf("ДляPWA");
      var c1p = head.indexOf("Для1С");
      if (iP >= 0 && iId >= 0) {
        for (var r = 1; r < vals.length; r++) {
          if (String(vals[r][iP] || "").trim() !== "1") continue;
          var idv = String(vals[r][iId] || "").trim();
          if (!wanted[idv]) continue;
          if (c1p >= 0 && String(vals[r][c1p] || "").trim() === "1") continue;
          var iVer = head.indexOf("Версия");
          if (versions[idv] && iVer >= 0 && String(vals[r][iVer] || "").trim() !== String(versions[idv])) continue;
          setTextCell(sh, r + 1, iP + 1, "0");
          updated++;
        }
      }
    }
  }
  if (deletedIds.length) {
    var dsh = ss.getSheetByName("Deleted");
    if (dsh && dsh.getLastRow() >= 1 && dsh.getLastColumn() >= 1) {
      var dw = {};
      deletedIds.forEach(function(s) { dw[s] = 1; });
      var dvals = dsh.getRange(1, 1, dsh.getLastRow(), dsh.getLastColumn()).getValues();
      var dhead = dvals[0].map(function(x) { return String(x || "").trim(); });
      var dId = dhead.indexOf("Идентификатор"), dP = dhead.indexOf("ДляPWA"), d1 = dhead.indexOf("Для1С"), dList = dhead.indexOf("Лист"), dVer = dhead.indexOf("Версия");
      if (dId >= 0 && dP >= 0) {
        var kind = String(cfg.name || "");
        for (var dr = 1; dr < dvals.length; dr++) {
          if (String(dvals[dr][dP] || "").trim() !== "1") continue;
          var did = String(dvals[dr][dId] || "").trim();
          if (!dw[did]) continue;
          if (d1 >= 0 && String(dvals[dr][d1] || "").trim() === "1") continue;
          if (dList >= 0 && kind && String(dvals[dr][dList] || "").trim().toLowerCase() !== kind.toLowerCase()) continue;
          if (deletedVersions[did] && dVer >= 0 && String(dvals[dr][dVer] || "").trim() !== String(deletedVersions[did])) continue;
          setTextCell(dsh, dr + 1, dP + 1, "0");
          updated++;
        }
      }
    }
  }
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, acked: updated });
}
function handlePayload(payload) {
  if (!payload) return jsonOut({ ok: false, error: "bad payload" });
  if (String(payload.action || "") === "ensure") return ensureAllHeaders();
  if (String(payload.action || "") === "changes") return jsonOut(handleChanges(payload));
  var kind = String(payload.sheet || "All");
  var cfg = CONFIG[kind];
  if (!cfg) return jsonOut({ ok: false, error: "unknown sheet " + kind });
  var ss = SpreadsheetApp.openById(cfg.spreadsheetId || SHEET_ID);
  var sh = null;
  if (cfg.sheetGid) {
    var allSh = ss.getSheets();
    for (var si = 0; si < allSh.length; si++) {
      if (allSh[si].getSheetId() === cfg.sheetGid) { sh = allSh[si]; break; }
    }
    if (!sh && allSh.length) sh = allSh[0];
  }
  if (!sh) sh = ss.getSheetByName(cfg.name);
  if (!sh && cfg.dicts) sh = ss.insertSheet(cfg.name);
  if (!sh) return jsonOut({ ok: false, error: "no sheet " + cfg.name });
  var action = String(payload.action || "");
  if (action === "ack") return handleAck(ss, sh, cfg, payload);
  if (action === "export") return exportSheet(sh, cfg, payload);
  if (action === "patch") {
    var patchIds = (payload.patches || []).map(function(x) { return x && x.id; });
    var patchBlock = rejectPendingSync(sh, cfg, patchIds);
    if (patchBlock) return patchBlock;
    return patchRows(sh, cfg, payload);
  }
  var tz = ss.getSpreadsheetTimeZone() || "GMT+3";
  var itemList = payload.items || (payload.item ? [payload.item] : []);
  var idList = normalizeIds(payload.ids && payload.ids.length ? payload.ids : itemList.map(function(x) { return x && x.Идентификатор; }).concat(payload.id ? [payload.id] : []));
  if (cfg.dicts) {
    if (action === "replace" || action === "upsert") return replaceDicts(sh, itemList);
    return jsonOut({ ok: false, error: "unknown action" });
  }
  if (cfg.expenses) {
    var expBlock = rejectPendingSync(sh, cfg, idList); if (expBlock) return expBlock;
    if (action === "upsert") return upsertExpenses(sh, itemList, tz);
    if (action === "delete") return deleteExpenses(ss, sh, idList, itemList, tz);
    return jsonOut({ ok: false, error: "unknown action" });
  }
  if (cfg.buy) {
    var buyBlock = rejectPendingSync(sh, cfg, idList); if (buyBlock) return buyBlock;
    if (action === "upsert") return upsertBuy(sh, itemList, tz);
    if (action === "delete") return deleteBuy(ss, sh, idList, itemList, tz);
    return jsonOut({ ok: false, error: "unknown action" });
  }
  if (action === "upsert") {
    var mainBlock = rejectPendingSync(sh, cfg, idList); if (mainBlock) return mainBlock;
    var upRes = upsert(sh, cfg, itemList);
    if (kind === "All") rebuildTaskViews();
    return upRes;
  }
  if (action === "delete") {
    var delBlock = rejectPendingSync(sh, cfg, idList); if (delBlock) return delBlock;
    archiveMainDeleted(ss, kind, sh, cfg, idList, itemList, tz);
    var delRes = removeRows(sh, cfg, idList);
    if (kind === "All") rebuildTaskViews();
    return delRes;
  }
  return jsonOut({ ok: false, error: "unknown action" });
}
function normalizeIds(ids) {
  var seen = {}, out = [];
  (ids || []).forEach(function(x) {
    var s = String(x || "").trim();
    if (s && !seen[s]) { seen[s] = 1; out.push(s); }
  });
  return out;
}
function deletedTs(tz) { return Utilities.formatDate(new Date(), tz || "GMT+3", "dd.MM.yyyy HH:mm:ss"); }
function deletedValText(v, tz) {
  if (v === undefined || v === null) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, tz || "GMT+3", "dd.MM.yyyy HH:mm:ss");
  return v;
}
function ensureDeletedSheet(ss, header) {
  var sh = null;
  try { sh = ss.getSheetByName("Deleted"); } catch (e) { sh = null; }
  if (!sh) sh = ss.insertSheet("Deleted");
  if (!sh) return null;
  if (sh.getLastRow() < 1) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
  } else {
    var first = sh.getRange(1, 1, 1, header.length).getValues()[0];
    var need = false;
    for (var i = 0; i < header.length; i++) if (String(first[i] || "").trim() !== header[i]) { need = true; break; }
    if (need) sh.getRange(1, 1, 1, header.length).setValues([header]);
  }
  return sh;
}
function appendDeletedRows(sh, rows) {
  if (!sh || !rows || !rows.length) return;
  var start = sh.getLastRow() + 1;
  appendTextRows(sh, start, rows);
}
var MAIN_DELETED_HEADER = ["ДатаУдаления", "Лист", "Идентификатор", "ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Период", "ТекстЗаписи", "ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий", "Напоминание", "Дата", "Для1С", "ДляPWA", "Версия"];
function rowObjectsForIds(sh, cfg, ids) {
  var out = {};
  var lastRow = sh.getLastRow();
  if (lastRow < 1) return out;
  var hasHeader = sheetHasHeader(sh, cfg);
  var idCol = findIdCol(sh, cfg, hasHeader);
  var map = buildIdMap(sh, cfg, hasHeader, idCol);
  var lastCol = Math.max(sh.getLastColumn(), cfg.fields.length + 1, idCol);
  var header = hasHeader ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  (ids || []).forEach(function(id) {
    var s = String(id || "").trim();
    var r = map[s];
    if (!r) return;
    var vals = sh.getRange(r, 1, 1, lastCol).getValues()[0];
    var obj = {};
    for (var i = 0; i < lastCol; i++) {
      var name = hasHeader ? String(header[i] || "").trim() : "";
      if (name && !(name in obj)) obj[name] = vals[i];
    }
    for (var j = 0; j < cfg.fields.length; j++) {
      var f = cfg.fields[j];
      if (!(f in obj)) obj[f] = vals[j];
    }
    if (!obj["Идентификатор"]) obj["Идентификатор"] = vals[idCol - 1];
    out[s] = obj;
  });
  return out;
}
function archiveMainDeleted(ss, kind, sh, cfg, ids, items, tz) {
  var normIds = normalizeIds(ids);
  if (!normIds.length) return;
  var snap = {};
  (items || []).forEach(function(it) {
    if (it && it.Идентификатор) snap[String(it.Идентификатор).trim()] = it;
  });
  var fromSheet = rowObjectsForIds(sh, cfg, normIds);
  var delTs = deletedTs(tz), rows = [];
  normIds.forEach(function(id) {
    var src = snap[id] || fromSheet[id];
    if (!src) return;
    var row = MAIN_DELETED_HEADER.map(function(col) {
      if (col === "ДатаУдаления") return delTs;
      if (col === "Лист") return kind;
      if (col === "Идентификатор") return src.Идентификатор || id;
      if (col === "Для1С") return "1";
      if (col === "ДляPWA") return "0";
      if (col === "Версия") return nowVer();
      return deletedValText(src[col], tz);
    });
    rows.push(row);
  });
  if (!rows.length) return;
  var dsh = ensureDeletedSheet(ss, MAIN_DELETED_HEADER);
  appendDeletedRows(dsh, rows);
}
function pad2(n) { return n < 10 ? "0" + n : String(n); }
function taskDateKey(v) {
  if (!v) return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return v.getFullYear() + "-" + pad2(v.getMonth() + 1) + "-" + pad2(v.getDate());
  var s = String(v).trim();
  var m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(s);
  if (m) return m[3] + "-" + m[2] + "-" + m[1];
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  return "";
}
function rebuildTaskViews() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var all = ss.getSheetByName("All"); if (!all) return;
  var last = all.getLastRow(); if (last < 2) { writeTaskView(ss, "Today", []); writeTaskView(ss, "Upcoming", []); return; }
  var vals = all.getRange(2, 1, last - 1, 7).getValues();
  var d = new Date(), today = Utilities.formatDate(d, ss.getSpreadsheetTimeZone() || "GMT+3", "yyyy-MM-dd");
  var todayRows = [], upcomingRows = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i], st = String(row[5] || "").trim();
    if (st !== "Не начато" && st !== "В работе") continue;
    var dk = taskDateKey(row[0]); if (!dk) continue;
    if (dk === today) todayRows.push(row);
    else if (dk > today) upcomingRows.push(row);
  }
  writeTaskView(ss, "Today", todayRows);
  writeTaskView(ss, "Upcoming", upcomingRows);
}
function writeTaskView(ss, name, rows) {
  var sh = ss.getSheetByName(name); if (!sh) return;
  var header = ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Идентификатор"];
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, 7).clearContent();
  if (sh.getLastRow() < 1 || !String(sh.getRange(1, 1).getValue() || "").trim()) sh.getRange(1, 1, 1, 7).setValues([header]);
  if (rows.length) sh.getRange(2, 1, rows.length, 7).setValues(rows);
}
var BUY_HEADER = ["Название", "Дата", "Статус", "Товар", "Количество", "Единица", "Место", "Куплено", "Идентификатор", "ИдентификаторСтроки", "Отменено", "Напоминание", "НапоминаниеОтправлено", "Для1С", "ДляPWA", "Версия", "Дела"];
function buyLinksText(v) {
  if (Object.prototype.toString.call(v) === "[object Array]") {
    return v.map(function(x) { return String(x == null ? "" : x).trim(); }).filter(function(x) { return !!x; }).join(",");
  }
  return String(v == null ? "" : v).trim();
}
var BUY_DELETED_HEADER = ["ДатаУдаления", "Название", "Дата", "Статус", "Товар", "Количество", "Единица", "Место", "Куплено", "Идентификатор", "ИдентификаторСтроки", "Отменено", "Напоминание", "Для1С", "ДляPWA", "Версия"];
function buyListsFromSheet(sh, ids) {
  var out = {};
  var info = buyRowsMap(sh);
  var lastRow = sh.getLastRow();
  if (lastRow >= info.start) {
    var lastCol = Math.max(sh.getLastColumn(), 11);
    var vals = sh.getRange(info.start, 1, lastRow - info.start + 1, lastCol).getValues();
    var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function(x) { return String(x || "").trim(); });
    function ci(n, def) { var k = head.indexOf(n); return k >= 0 ? k : def; }
    var cName = ci("Название", 0), cDate = ci("Дата", 1), cStat = ci("Статус", 2), cItem = ci("Товар", 3), cQty = ci("Количество", 4), cUnit = ci("Единица", 5), cPlace = ci("Место", 6), cBought = ci("Куплено", 7), cRow = ci("ИдентификаторСтроки", 9), cCancel = ci("Отменено", 10), cRem = ci("Напоминание", -1), cRemSent = ci("НапоминаниеОтправлено", -1);
    (ids || []).forEach(function(id) {
      var rows = info.map[id];
      if (!rows || !rows.length) return;
      var list = { Идентификатор: id, Название: "", Дата: "", Статус: "", Напоминание: "", НапоминаниеОтправлено: "", Товары: [] };
      rows.forEach(function(rr) {
        var row = vals[rr - info.start] || [];
        if (!list.Название) list.Название = row[cName] || "";
        if (!list.Дата) list.Дата = row[cDate] || "";
        if (!list.Статус) list.Статус = row[cStat] || "";
        if (!list.Напоминание && cRem >= 0) list.Напоминание = row[cRem] || "";
        if (!list.НапоминаниеОтправлено && cRemSent >= 0) list.НапоминаниеОтправлено = row[cRemSent] || "";
        var itemName = String(row[cItem] || "").trim();
        var rowId = String(row[cRow] || "").trim();
        if (!itemName && (!rowId || rowId === id + "-meta")) return;
        var bought = /^(true|1|да|yes|куплено|✓|☑|x|х)$/i.test(String(row[cBought] || "").trim());
        var canceled = /^(true|1|да|yes|куплено|✓|☑|x|х)$/i.test(String(row[cCancel] || "").trim());
        if (canceled) bought = false;
        list.Товары.push({
          Идентификатор: rowId || (id + "-r" + list.Товары.length),
          Товар: itemName,
          Количество: Number(row[cQty]) || 0,
          Единица: String(row[cUnit] == null ? "" : row[cUnit]),
          Место: row[cPlace] || "",
          Куплено: bought,
          Отменено: canceled
        });
      });
      out[id] = list;
    });
  }
  return out;
}
function archiveBuyDeleted(ss, sh, ids, items, tz) {
  var normIds = normalizeIds(ids);
  if (!normIds.length) return;
  var snap = {};
  (items || []).forEach(function(l) {
    if (l && l.Идентификатор) snap[String(l.Идентификатор).trim()] = l;
  });
  var fromSheet = buyListsFromSheet(sh, normIds);
  var delTs = deletedTs(tz), rows = [];
  normIds.forEach(function(id) {
    var list = snap[id] || fromSheet[id];
    if (!list) return;
    var listId = String(list.Идентификатор || id).trim();
    var name = list.Название || "Новый список";
    var status = list.Статус || "Черновик";
    var dateVal = list.Дата ? appDateVal(list.Дата, tz) : "";
    var goods = list.Товары || [];
    if (!goods.length) {
      rows.push([delTs, name, dateVal, status, "", "", "", "", "", listId, listId + "-meta", "", deletedValText(list.Напоминание, tz), "1", "0", nowVer()]);
    } else {
      goods.forEach(function(g, idx) {
        g = g || {};
        var rowId = String(g.Идентификатор || (listId + "-r" + idx)).trim();
        var canceled = !!g.Отменено;
        var bought = !canceled && !!g.Куплено;
        rows.push([delTs, name, dateVal, status, g.Товар || "", numText(g.Количество), g.Единица || "", g.Место || "", bought ? "TRUE" : "FALSE", listId, rowId, canceled ? "TRUE" : "FALSE", deletedValText(list.Напоминание, tz), "1", "0", nowVer()]);
      });
    }
  });
  if (!rows.length) return;
  var dsh = ensureDeletedSheet(ss, BUY_DELETED_HEADER);
  appendDeletedRows(dsh, rows);
}
function deleteBuy(ss, sh, ids, items, tz) {
  var normIds = normalizeIds(ids);
  archiveBuyDeleted(ss, sh, normIds, items, tz);
  var info = buyRowsMap(sh);
  var del = {};
  normIds.forEach(function(id) {
    (info.map[id] || []).forEach(function(rr) { del[rr] = 1; });
  });
  var rows = Object.keys(del).map(Number).sort(function(a, b) { return b - a; });
  rows.forEach(function(rr) { sh.deleteRow(rr); });
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, deleted: rows.length });
}
function buyRowsMap(sh) {
  var lastRow = sh.getLastRow();
  var header = lastRow && /Название/i.test(String(sh.getRange(1, 1).getValue() || ""));
  var start = header ? 2 : 1;
  var map = {};
  if (lastRow >= start) {
    var vals = sh.getRange(start, 9, lastRow - start + 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var id = String(vals[i][0] || "").trim();
      if (id) { if (!map[id]) map[id] = []; map[id].push(start + i); }
    }
  }
  return { start: start, map: map };
}
function upsertBuy(sh, items, tz) {
  var layout = ensureHeaderCols(sh, BUY_HEADER);
  var info = buyRowsMap(sh);
  function mkRow(name, dateVal, status, itemName, qty, unit, place, bought, listId, rowId, canceled, remVal, links, remSent) {
    var arr = [];
    for (var z = 0; z < layout.width; z++) arr.push("");
    function set(n, v) { var c = layout.col[n]; if (c) arr[c - 1] = v; }
    set("Название", name); set("Дата", dateVal); set("Статус", status); set("Товар", itemName); set("Количество", qty); set("Единица", unit); set("Место", place); set("Куплено", bought); set("Идентификатор", listId); set("ИдентификаторСтроки", rowId); set("Отменено", canceled); set("Напоминание", remVal); set("НапоминаниеОтправлено", remSent); set("Дела", links || "");
    setSvc(arr, layout, true, false, nowVer());
    return arr;
  }
  var deleteSet = {}, appended = [], updated = 0;
  for (var n = 0; n < items.length; n++) {
    var list = items[n]; if (!list) continue;
    var listId = String(list.Идентификатор || "").trim(); if (!listId) continue;
    var existing = (info.map[listId] || []).slice();
    var goods = list.Товары || [];
    var dateVal = list.Дата ? appDateVal(list.Дата, tz) : "";
    var remVal = list.Напоминание ? appDateVal(list.Напоминание, tz) : "";
    var remSentVal = /^(1|true|да|yes|t|истина)$/i.test(String(list.НапоминаниеОтправлено == null ? "" : list.НапоминаниеОтправлено).trim()) ? "1" : "0";
    var linksVal = buyLinksText(list.Дела);
    var name = list.Название || "Новый список", status = list.Статус || "Черновик";
    if (!goods.length) {
      var metaRow = mkRow(name, dateVal, status, "", "", "", "", "", listId, listId + "-meta", "", remVal, linksVal, remSentVal);
      if (existing.length) { var mr = existing.shift(); setTextRow(sh, mr, metaRow); updated++; }
      else appended.push(metaRow);
    } else {
      for (var g = 0; g < goods.length; g++) {
        var it = goods[g] || {};
        var rowId = String(it.Идентификатор || (listId + "-r" + g)).trim();
        var canceled = !!it.Отменено;
        var bought = !canceled && !!it.Куплено;
        var vals = mkRow(name, dateVal, status, it.Товар || "", numText(it.Количество), it.Единица || "", it.Место || "", bought ? "TRUE" : "FALSE", listId, rowId, canceled ? "TRUE" : "FALSE", remVal, linksVal, remSentVal);
        if (existing.length) { var tr = existing.shift(); setTextRow(sh, tr, vals); updated++; }
        else appended.push(vals);
      }
    }
    existing.forEach(function(rr) { deleteSet[rr] = 1; });
  }
  var dels = Object.keys(deleteSet).map(Number).sort(function(a, b) { return b - a; });
  dels.forEach(function(rr) { sh.deleteRow(rr); });
  if (appended.length) appendTextRows(sh, sh.getLastRow() + 1, appended);
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, updated: updated, appended: appended.length, deleted: dels.length });
}
function tzOffsetMs(date, tz) {
  var s = String(Utilities.formatDate(date, tz, "Z") || "");
  var m = s.match(/([+-])(\d{2}):?(\d{2})/);
  if (!m) return 0;
  var sign = m[1] === "-" ? -1 : 1;
  return sign * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10)) * 60000;
}
function appDateVal(s, tz) {
  if (!s) return "";
  if (Object.prototype.toString.call(s) === "[object Date]") return Utilities.formatDate(s, tz || "GMT+3", "dd.MM.yyyy HH:mm:ss");
  var str = String(s).trim();
  var m = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return pad2(+m[1]) + "." + pad2(+m[2]) + "." + m[3] + " " + pad2(+(m[4] || 0)) + ":" + pad2(+(m[5] || 0)) + ":" + pad2(+(m[6] || 0));
  var im = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (im) return im[3] + "." + im[2] + "." + im[1] + " " + pad2(+(im[4] || 0)) + ":" + pad2(+(im[5] || 0)) + ":" + pad2(+(im[6] || 0));
  return str;
}
function expensesRowsMap(sh) {
  var lastRow = sh.getLastRow();
  var header = lastRow && /Дата/i.test(String(sh.getRange(1, 1).getValue() || ""));
  var start = header ? 2 : 1;
  var map = {};
  if (lastRow >= start) {
    var vals = sh.getRange(start, 6, lastRow - start + 1, 1).getValues();
    for (var i = 0; i < vals.length; i++) {
      var id = String(vals[i][0] || "").trim();
      if (id) { if (!map[id]) map[id] = []; map[id].push(start + i); }
    }
  }
  return { start: start, map: map };
}
function upsertExpenses(sh, items, tz) {
  var layout = ensureHeaderCols(sh, EXP_HEADER);
  var info = expensesRowsMap(sh);
  function mkRow(dateVal, num, typeName, sum, desc, docId, rowId, typeId) {
    var arr = [];
    for (var z = 0; z < layout.width; z++) arr.push("");
    function set(n, v) { var c = layout.col[n]; if (c) arr[c - 1] = v; }
    set("Дата", dateVal); set("Номер", num); set("ВидРасхода", typeName); set("СуммаРасхода", sum); set("Описание", desc); set("Идентификатор", docId); set("ИдентификаторСтроки", rowId); set("ВидРасходаИд", typeId);
    setSvc(arr, layout, true, false, nowVer());
    return arr;
  }
  var deleteSet = {};
  var appended = [];
  var updated = 0;
  for (var n = 0; n < items.length; n++) {
    var doc = items[n];
    if (!doc) continue;
    var docId = String(doc.Идентификатор || "").trim();
    if (!docId) continue;
    var existingByRowId = {}, existing = (info.map[docId] || []).slice();
    existing.forEach(function(rr) {
      var rowIdCol = layout.col["ИдентификаторСтроки"];
      var rowId = rowIdCol ? String(sh.getRange(rr, rowIdCol).getValue() || "").trim() : "";
      if (rowId) existingByRowId[rowId] = rr;
    });
    var rows = doc.Расходы || [];
    var dateVal = appDateVal(doc.Дата || "", tz);
    var num = doc.Номер || "";
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r] || {};
      var rowId = String(row.Идентификатор || (docId + "-r" + r)).trim();
      var vals = mkRow(dateVal, num, row.ВидРасходаНаименование || "", numText(row.СуммаРасхода), row.Описание || "", docId, rowId, row.ВидРасхода || "");
      var safeRow = existingByRowId[rowId];
      if (safeRow) {
        var oldPwa = layout.col["ДляPWA"] ? String(sh.getRange(safeRow, layout.col["ДляPWA"]).getValue() || "").trim() : "0";
        var oldOneC = layout.col["Для1С"] ? String(sh.getRange(safeRow, layout.col["Для1С"]).getValue() || "").trim() : "0";
        if (oldPwa === "1" || oldOneC === "1") safeRow = 0;
      }
      if (safeRow) {
        var targetRow = existingByRowId[rowId];
        delete existingByRowId[rowId];
        setTextRow(sh, targetRow, vals);
        updated++;
      } else {
        appended.push(vals);
      }
    }
    Object.keys(existingByRowId).forEach(function(rowId) {
      var rr = existingByRowId[rowId];
      var pwa = layout.col["ДляPWA"] ? String(sh.getRange(rr, layout.col["ДляPWA"]).getValue() || "").trim() : "0";
      var oneC = layout.col["Для1С"] ? String(sh.getRange(rr, layout.col["Для1С"]).getValue() || "").trim() : "0";
      if (pwa !== "1" && oneC !== "1") deleteSet[rr] = 1;
    });
  }
  var dels = Object.keys(deleteSet).map(Number).sort(function(a, b) { return b - a; });
  dels.forEach(function(rr) { sh.deleteRow(rr); });
  if (appended.length) appendTextRows(sh, sh.getLastRow() + 1, appended);
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, updated: updated, appended: appended.length, deleted: dels.length });
}
var EXP_HEADER = ["Дата", "Номер", "ВидРасхода", "СуммаРасхода", "Описание", "Идентификатор", "ИдентификаторСтроки", "ВидРасходаИд", "Для1С", "ДляPWA", "Версия"];
var EXP_DELETED_HEADER = ["ДатаУдаления", "Дата", "Номер", "ВидРасхода", "СуммаРасхода", "Описание", "Идентификатор", "ИдентификаторСтроки", "ВидРасходаИд", "Для1С", "ДляPWA", "Версия"];
function expenseDocsFromSheet(sh, ids) {
  var out = {};
  var info = expensesRowsMap(sh);
  var lastRow = sh.getLastRow();
  if (lastRow >= info.start) {
    var lastCol = Math.max(sh.getLastColumn(), 7);
    var vals = sh.getRange(info.start, 1, lastRow - info.start + 1, lastCol).getValues();
    var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function(x) { return String(x || "").trim(); });
    function ci(n, def) { var k = head.indexOf(n); return k >= 0 ? k : def; }
    var cDate = ci("Дата", 0), cNum = ci("Номер", 1), cType = ci("ВидРасхода", 2), cSum = ci("СуммаРасхода", 3), cDesc = ci("Описание", 4), cRow = ci("ИдентификаторСтроки", 6), cTypeId = ci("ВидРасходаИд", -1);
    (ids || []).forEach(function(id) {
      var rows = info.map[id];
      if (!rows || !rows.length) return;
      var doc = { Идентификатор: id, Дата: "", Номер: "", Содержание: "", Сумма: 0, Расходы: [] };
      rows.forEach(function(rr) {
        var row = vals[rr - info.start] || [];
        if (!doc.Дата && row[cDate]) doc.Дата = row[cDate];
        if (!doc.Номер && row[cNum]) doc.Номер = row[cNum];
        var sum = Number(row[cSum]) || 0;
        doc.Сумма += sum;
        doc.Расходы.push({ Идентификатор: String(row[cRow] || ""), ВидРасхода: cTypeId >= 0 ? (row[cTypeId] || "") : "", ВидРасходаНаименование: row[cType] || "", СуммаРасхода: sum, Описание: row[cDesc] || "" });
      });
      out[id] = doc;
    });
  }
  return out;
}
function archiveExpensesDeleted(ss, sh, ids, items, tz) {
  var normIds = normalizeIds(ids);
  if (!normIds.length) return;
  var snap = {};
  (items || []).forEach(function(d) {
    if (d && d.Идентификатор) snap[String(d.Идентификатор).trim()] = d;
  });
  var fromSheet = expenseDocsFromSheet(sh, normIds);
  var delTs = deletedTs(tz), rows = [];
  normIds.forEach(function(id) {
    var doc = snap[id] || fromSheet[id];
    if (!doc) return;
    var docId = String(doc.Идентификатор || id).trim();
    var dateVal = doc.Дата ? appDateVal(doc.Дата, tz) : "";
    var num = doc.Номер || "";
    var lines = doc.Расходы || [];
    if (!lines.length) {
      rows.push([delTs, dateVal, num, "", numText(doc.Сумма), doc.Содержание || "", docId, docId + "-meta", "", "1", "0", nowVer()]);
    } else {
      lines.forEach(function(r, idx) {
        r = r || {};
        rows.push([delTs, dateVal, num, r.ВидРасходаНаименование || "", numText(r.СуммаРасхода), r.Описание || "", docId, r.Идентификатор || (docId + "-r" + idx), r.ВидРасхода || "", "1", "0", nowVer()]);
      });
    }
  });
  if (!rows.length) return;
  var dsh = ensureDeletedSheet(ss, EXP_DELETED_HEADER);
  appendDeletedRows(dsh, rows);
}
function deleteExpenses(ss, sh, ids, items, tz) {
  var normIds = normalizeIds(ids);
  archiveExpensesDeleted(ss, sh, normIds, items, tz);
  var info = expensesRowsMap(sh);
  var del = {};
  normIds.forEach(function(id) {
    (info.map[id] || []).forEach(function(rr) { del[rr] = 1; });
  });
  var rows = Object.keys(del).map(Number).sort(function(a, b) { return b - a; });
  rows.forEach(function(rr) { sh.deleteRow(rr); });
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, deleted: rows.length });
}

function sheetHasHeader(sh, cfg) {
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (!lastRow) return false;
  var first = sh.getRange(1, 1, 1, Math.max(lastCol, cfg.idCol)).getValues()[0];
  for (var i = 0; i < first.length; i++) {
    if (String(first[i] || "").trim() === cfg.fields[0]) return true;
  }
  return false;
}

function findIdCol(sh, cfg, hasHeader) {
  if (!hasHeader) return cfg.idCol;
  var w = Math.max(sh.getLastColumn(), cfg.idCol);
  var head = sh.getRange(1, 1, 1, w).getValues()[0];
  for (var i = 0; i < head.length; i++) {
    if (String(head[i] || "").trim() === "Идентификатор") return i + 1;
  }
  return cfg.idCol;
}

function buildIdMap(sh, cfg, hasHeader, idCol) {
  var map = {};
  var lastRow = sh.getLastRow();
  var start = hasHeader ? 2 : 1;
  if (lastRow < start) return map;
  var vals = sh.getRange(start, idCol, lastRow - start + 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    var id = String(vals[i][0] || "").trim();
    if (id) map[id] = start + i;
  }
  return map;
}

function ensureHeaderCols(sh, headerList) {
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (lastRow < 1) {
    sh.getRange(1, 1, 1, headerList.length).setValues([headerList]);
  } else {
    var firstCell = String(sh.getRange(1, 1).getValue() || "").trim();
    if (firstCell !== headerList[0]) {
      sh.insertRowBefore(1);
      var hdr0 = headerList.slice();
      for (var z = hdr0.length; z < Math.max(lastCol, headerList.length); z++) hdr0.push("");
      sh.getRange(1, 1, 1, hdr0.length).setValues([hdr0]);
    }
  }
  var w2 = Math.max(1, sh.getLastColumn());
  var h2 = sh.getRange(1, 1, 1, w2).getValues()[0].map(function(x) { return String(x || "").trim(); });
  var changed2 = false;
  headerList.forEach(function(name) {
    if (!name || h2.indexOf(name) !== -1) return;
    var blank = -1;
    for (var bi = 0; bi < h2.length; bi++) if (!h2[bi]) { blank = bi; break; }
    if (blank >= 0) h2[blank] = name; else h2.push(name);
    changed2 = true;
  });
  if (changed2) sh.getRange(1, 1, 1, h2.length).setValues([h2]);
  var map = {};
  h2.forEach(function(n, i) { if (n && map[n] === undefined) map[n] = i + 1; });
  return { header: h2, col: map, width: h2.length };
}
function ensureMainSheetLayout(sh, cfg) {
  var header = (cfg.header || []).slice();
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  var has = sheetHasHeader(sh, cfg);
  if (lastRow > 0 && !has) {
    var legacy = cfg.legacyFields || cfg.fields || [];
    var width = Math.max(lastCol, cfg.idCol || 1, header.length);
    var hdr = [];
    for (var i = 0; i < width; i++) {
      var colNo = i + 1;
      if (colNo === cfg.idCol) hdr.push("Идентификатор");
      else if (i < legacy.length) hdr.push(legacy[i]);
      else hdr.push("");
    }
    sh.insertRowBefore(1);
    sh.getRange(1, 1, 1, width).setValues([hdr]);
    lastRow = sh.getLastRow(); lastCol = sh.getLastColumn();
  } else if (lastRow < 1) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    lastRow = 1; lastCol = header.length;
  }
  var width2 = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, width2).getValues()[0].map(function(x) { return String(x || "").trim(); });
  var changed = false;
  header.forEach(function(name) {
    if (!name || head.indexOf(name) !== -1) return;
    var blank = -1;
    for (var bi = 0; bi < head.length; bi++) if (!head[bi]) { blank = bi; break; }
    if (blank >= 0) head[blank] = name; else head.push(name);
    changed = true;
  });
  if (changed) sh.getRange(1, 1, 1, head.length).setValues([head]);
  var map = {};
  head.forEach(function(n, i) { if (n && map[n] === undefined) map[n] = i + 1; });
  return { header: head, col: map, idCol: map["Идентификатор"] || cfg.idCol || 1, width: head.length };
}
function fieldValue(cfg, it, f) {
  var v = it ? it[f] : "";
  if (v === undefined || v === null) v = "";
  if (f === "КоличествоДней") return numText(v) || "0";
  return v;
}
function rowValues(cfg, it) {
  var arr = [];
  for (var i = 0; i < cfg.fields.length; i++) arr.push(fieldValue(cfg, it, cfg.fields[i]));
  return arr;
}
function replaceDicts(sh, items) {
  var layout = ensureHeaderCols(sh, ["Вид", "Значение"]);
  var rows = [], seen = {};
  (items || []).forEach(function(it) {
    if (!it) return;
    var kind = String(it.kind || it["Вид"] || "").trim();
    var val = String(it.value || it["Значение"] || "").trim();
    if (!kind || !val || val === "__new__") return;
    var k = kind + "|" + val.toLowerCase().replace(/ё/g, "е");
    if (seen[k]) return; seen[k] = 1;
    rows.push([kind, val]);
  });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 2)).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 2).setValues(rows);
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, count: rows.length });
}

function upsert(sh, cfg, items) {
  var layout = ensureMainSheetLayout(sh, cfg);
  var ids = buildIdMap(sh, cfg, true, layout.idCol);
  var appended = [], updated = 0;
  for (var n = 0; n < items.length; n++) {
    var it = items[n]; if (!it) continue;
    var id = String(it.Идентификатор || "").trim(); if (!id) continue;
    var row = ids[id];
    var verNow = nowVer();
    if (row) {
      for (var f = 0; f < cfg.fields.length; f++) {
        var name = cfg.fields[f], colNo = layout.col[name];
        if (!colNo) continue;
        setTextCell(sh, row, colNo, fieldValue(cfg, it, name));
      }
      writeSvcRow(sh, row, layout, true, false, verNow);
      updated++;
    } else {
      var arr = [];
      for (var k = 0; k < layout.width; k++) arr.push("");
      for (var f2 = 0; f2 < cfg.fields.length; f2++) {
        var nm = cfg.fields[f2], cNo = layout.col[nm];
        if (cNo) arr[cNo - 1] = fieldValue(cfg, it, nm);
      }
      var idNo = layout.col["Идентификатор"] || layout.idCol;
      arr[idNo - 1] = id;
      setSvc(arr, layout, true, false, nowVer());
      appended.push(arr); ids[id] = -1;
    }
  }
  if (appended.length) {
    var startRow = sh.getLastRow() + 1;
    appendTextRows(sh, startRow, appended);
  }
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, updated: updated, appended: appended.length });
}

// Частичное обновление полей для All/Notes/Vacations.
// Списки покупок и расходы остаются атомарными upsert, т.к. имеют дочерние строки.
function patchRows(sh, cfg, payload) {
  if (!cfg || cfg.expenses || cfg.buy || cfg.dicts) return jsonOut({ ok: false, error: "partial patch unsupported for this sheet" });
  var patches = payload && payload.patches || [];
  if (!patches.length) return jsonOut({ ok: true, updated: 0, appended: 0 });
  var layout = ensureMainSheetLayout(sh, cfg);
  var ids = buildIdMap(sh, cfg, true, layout.idCol);
  var appended = [], updated = 0;
  for (var n = 0; n < patches.length; n++) {
    var p = patches[n] || {};
    var id = String(p.id || "").trim();
    var fields = p.fields || {};
    if (!id) continue;
    var row = ids[id];
    if (!row) {
      var isCreate = fields.__create === true;
      if (!isCreate) continue;
      var item = {};
      cfg.fields.forEach(function(name) { if (Object.prototype.hasOwnProperty.call(fields, name)) item[name] = fields[name]; });
      item.Идентификатор = id;
      var arr = [];
      for (var k = 0; k < layout.width; k++) arr.push("");
      cfg.fields.forEach(function(name) {
        var colNo = layout.col[name];
        if (colNo) arr[colNo - 1] = fieldValue(cfg, item, name);
      });
      var idNo = layout.col["Идентификатор"] || layout.idCol;
      arr[idNo - 1] = id;
      setSvc(arr, layout, true, false, nowVer());
      appended.push(arr);
      ids[id] = -1;
      continue;
    }
    var changed = false;
    cfg.fields.forEach(function(name) {
      if (!Object.prototype.hasOwnProperty.call(fields, name)) return;
      var colNo = layout.col[name];
      if (!colNo) return;
      setTextCell(sh, row, colNo, fieldValue(cfg, fields, name));
      changed = true;
    });
    if (changed) {
      writeSvcRow(sh, row, layout, true, false, nowVer());
      updated++;
    }
  }
  if (appended.length) appendTextRows(sh, sh.getLastRow() + 1, appended);
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, updated: updated, appended: appended.length });
}

function removeRows(sh, cfg, ids) {
  var hasHeader = sheetHasHeader(sh, cfg);
  var idCol = findIdCol(sh, cfg, hasHeader);
  var map = buildIdMap(sh, cfg, hasHeader, idCol);
  var targets = {};
  (ids || []).forEach(function(id) {
    var s = String(id || "").trim();
    if (s && map[s]) targets[map[s]] = 1;
  });
  var rows = Object.keys(targets).map(Number).sort(function(a, b) { return b - a; });
  rows.forEach(function(r) { sh.deleteRow(r); });
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, deleted: rows.length });
}

function exportSheet(sh, cfg, payload) {
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  var header = [], rows = [], objects = [], hasHeader = false;
  if (lastRow < 1 || lastCol < 1) {
    return jsonOut({ ok: true, sheet: cfg.name, serviceReady: false, header: header, rows: rows, objects: objects, hasHeader: false });
  }
  var tz = sh.getParent().getSpreadsheetTimeZone() || "GMT+3";
  var vals = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var first = vals[0].map(function(x) { return sheetCellText(x, tz); });
  hasHeader = first.some(function(x) { return /^(Идентификатор|Дата|ДатаВыполнения|ДатаУдаления|ТекстДела|ТекстЗаписи|Название|ВидРасхода|Лист)$/.test(String(x).trim()); });
  var start = 0;
  if (hasHeader) { header = first.map(function(x) { return String(x || "").trim(); }); start = 1; }
  var onlyChanges = !!(payload && (payload.onlyChanges || payload.changesOnly || payload.filter === "changes"));
  var iPwa = header.indexOf("ДляPWA");
  var serviceReady = hasHeader && header.indexOf("Для1С") >= 0 && iPwa >= 0 && header.indexOf("Версия") >= 0;
  if (onlyChanges && !serviceReady) {
    return jsonOut({ ok: true, sheet: cfg.name, serviceReady: false, header: header, rows: [], objects: [], hasHeader: hasHeader });
  }
  for (var r = start; r < vals.length; r++) {
    var row = vals[r].map(function(x) { return sheetCellText(x, tz); });
    if (onlyChanges && String(row[iPwa] || "").trim() !== "1") continue;
    var hasAny = false;
    for (var c = 0; c < row.length; c++) if (String(row[c] || "").trim() !== "") { hasAny = true; break; }
    if (!hasAny) continue;
    rows.push(row);
    if (hasHeader) {
      var obj = {};
      for (var k = 0; k < header.length; k++) if (header[k]) obj[header[k]] = row[k];
      objects.push(obj);
    }
  }
  return jsonOut({ ok: true, sheet: cfg.name, serviceReady: serviceReady, header: header, rows: rows, objects: objects, hasHeader: hasHeader });
}
