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
    fields: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела"],
    header: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Идентификатор"]
  },
  Notes: {
    name: "Notes",
    idCol: 3,
    fields: ["Период", "ТекстЗаписи"],
    header: ["Период", "ТекстЗаписи", "Идентификатор"]
  },
  Vacations: {
    name: "Vacations",
    idCol: 7,
    fields: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий"],
    header: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий", "Идентификатор"]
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
  }
};

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.ping) {
      var ss = SpreadsheetApp.openById(SHEET_ID);
      var sh = ss.getSheetByName("All");
      return jsonOut({ ok: true, rows: sh ? Math.max(0, sh.getLastRow()) : 0 });
    }
    return handleParams(p);
  } catch (err) {
    return jsonOut({ ok: false, error: String((err && err.message) || err) });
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

function handlePayload(payload) {
  if (!payload) return jsonOut({ ok: false, error: "bad payload" });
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
  if (!sh) return jsonOut({ ok: false, error: "no sheet " + cfg.name });
  var action = String(payload.action || "");
  var tz = ss.getSpreadsheetTimeZone() || "GMT+3";
  if (cfg.expenses) {
    if (action === "upsert") return upsertExpenses(sh, payload.items || [payload.item], tz);
    if (action === "delete") return deleteExpenses(sh, payload.ids || [payload.id]);
    return jsonOut({ ok: false, error: "unknown action" });
  }
  if (cfg.buy) {
    if (action === "upsert") return upsertBuy(sh, payload.items || [payload.item], tz);
    if (action === "delete") return deleteBuy(sh, payload.ids || [payload.id]);
    return jsonOut({ ok: false, error: "unknown action" });
  }
  if (action === "upsert") {
    var upRes = upsert(sh, cfg, payload.items || [payload.item]);
    if (kind === "All") rebuildTaskViews();
    return upRes;
  }
  if (action === "delete") {
    var delRes = removeRows(sh, cfg, payload.ids || [payload.id]);
    if (kind === "All") rebuildTaskViews();
    return delRes;
  }
  return jsonOut({ ok: false, error: "unknown action" });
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
function deleteBuy(sh, ids) {
  var info = buyRowsMap(sh);
  var del = {};
  (ids || []).forEach(function(id) {
    var s = String(id || "").trim();
    (info.map[s] || []).forEach(function(rr) { del[rr] = 1; });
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
  var header = ["Название", "Дата", "Статус", "Товар", "Количество", "Единица", "Место", "Куплено", "Идентификатор", "ИдентификаторСтроки", "Отменено"];
  var lastRow = sh.getLastRow();
  if (lastRow < 1 || !/Название/i.test(String(sh.getRange(1, 1).getValue() || ""))) {
    sh.getRange(1, 1, 1, 11).setValues([header]);
  } else {
    var headVals = sh.getRange(1, 1, 1, 11).getValues()[0];
    if (!String(headVals[10] || "").trim()) sh.getRange(1, 11, 1, 1).setValues([["Отменено"]]);
  }
  var info = buyRowsMap(sh);
  var deleteSet = {}, appended = [], updated = 0;
  for (var n = 0; n < items.length; n++) {
    var list = items[n]; if (!list) continue;
    var listId = String(list.Идентификатор || "").trim(); if (!listId) continue;
    var existing = (info.map[listId] || []).slice();
    var goods = list.Товары || [];
    var dateVal = list.Дата ? appDateVal(list.Дата, tz) : "";
    var name = list.Название || "Список покупок", status = list.Статус || "Черновик";
    if (!goods.length) {
      var metaRow = [name, dateVal, status, "", "", "", "", "", listId, listId + "-meta", ""];
      if (existing.length) { var mr = existing.shift(); sh.getRange(mr, 1, 1, 11).setValues([metaRow]); updated++; }
      else appended.push(metaRow);
    } else {
      for (var g = 0; g < goods.length; g++) {
        var it = goods[g] || {};
        var rowId = String(it.Идентификатор || (listId + "-r" + g)).trim();
        var canceled = !!it.Отменено;
        var bought = !canceled && !!it.Куплено;
        var vals = [name, dateVal, status, it.Товар || "", Number(it.Количество) || 0, it.Единица || "шт", it.Место || "", bought ? "TRUE" : "FALSE", listId, rowId, canceled ? "TRUE" : "FALSE"];
        if (existing.length) { var tr = existing.shift(); sh.getRange(tr, 1, 1, 11).setValues([vals]); updated++; }
        else appended.push(vals);
      }
    }
    existing.forEach(function(rr) { deleteSet[rr] = 1; });
  }
  var dels = Object.keys(deleteSet).map(Number).sort(function(a, b) { return b - a; });
  dels.forEach(function(rr) { sh.deleteRow(rr); });
  if (appended.length) sh.getRange(sh.getLastRow() + 1, 1, appended.length, 11).setValues(appended);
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
  var m = String(s).match(/^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return s;
  var hh = +(m[4] || 0), mi = +(m[5] || 0), ss = +(m[6] || 0);
  if (!tz) return new Date(+m[3], +m[2] - 1, +m[1], hh, mi, ss);
  var utcMs = Date.UTC(+m[3], +m[2] - 1, +m[1], hh, mi, ss);
  var off = tzOffsetMs(new Date(utcMs), tz);
  off = tzOffsetMs(new Date(utcMs - off), tz);
  return new Date(utcMs - off);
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
  var info = expensesRowsMap(sh);
  var deleteSet = {};
  var appended = [];
  var updated = 0;
  for (var n = 0; n < items.length; n++) {
    var doc = items[n];
    if (!doc) continue;
    var docId = String(doc.Идентификатор || "").trim();
    if (!docId) continue;
    var existing = (info.map[docId] || []).slice();
    var rows = doc.Расходы || [];
    var dateVal = appDateVal(doc.Дата || "", tz);
    var num = doc.Номер || "";
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r] || {};
      var rowId = String(row.Идентификатор || (docId + "-r" + r)).trim();
      var vals = [dateVal, num, row.ВидРасходаНаименование || "", Number(row.СуммаРасхода) || 0, row.Описание || "", docId, rowId];
      if (existing.length) {
        var targetRow = existing.shift();
        sh.getRange(targetRow, 1, 1, 7).setValues([vals]);
        updated++;
      } else {
        appended.push(vals);
      }
    }
    existing.forEach(function(rr) { deleteSet[rr] = 1; });
  }
  var dels = Object.keys(deleteSet).map(Number).sort(function(a, b) { return b - a; });
  dels.forEach(function(rr) { sh.deleteRow(rr); });
  if (appended.length) {
    sh.getRange(sh.getLastRow() + 1, 1, appended.length, 7).setValues(appended);
  }
  SpreadsheetApp.flush();
  return jsonOut({ ok: true, updated: updated, appended: appended.length, deleted: dels.length });
}
function deleteExpenses(sh, ids) {
  var info = expensesRowsMap(sh);
  var del = {};
  (ids || []).forEach(function(id) {
    var s = String(id || "").trim();
    (info.map[s] || []).forEach(function(rr) { del[rr] = 1; });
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

function rowValues(cfg, it) {
  var arr = [];
  for (var i = 0; i < cfg.fields.length; i++) {
    var f = cfg.fields[i];
    var v = it ? it[f] : "";
    if (v === undefined || v === null) v = "";
    if (f === "КоличествоДней") v = Number(v) || 0;
    arr.push(v);
  }
  return arr;
}

function upsert(sh, cfg, items) {
  var hasHeader = sheetHasHeader(sh, cfg);
  var idCol = findIdCol(sh, cfg, hasHeader);
  var ids = buildIdMap(sh, cfg, hasHeader, idCol);
  var appended = [];
  var updated = 0;
  for (var n = 0; n < items.length; n++) {
    var it = items[n];
    if (!it) continue;
    var id = String(it.Идентификатор || "").trim();
    if (!id) continue;
    var vals = rowValues(cfg, it);
    var row = ids[id];
    if (row) {
      sh.getRange(row, 1, 1, cfg.fields.length).setValues([vals]);
      updated++;
    } else {
      appended.push(vals.concat([id]));
      ids[id] = -1;
    }
  }
  if (appended.length) {
    var startRow = sh.getLastRow() + 1;
    sh.getRange(startRow, 1, appended.length, cfg.fields.length + 1).setValues(appended);
  }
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
