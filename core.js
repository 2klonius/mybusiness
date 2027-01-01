(function setupIcon() {
  window.buildAppIconDataURL = function(size) {
    var c = document.createElement("canvas"); c.width = size; c.height = size;
    var ctx = c.getContext("2d"), s = size / 512;
    ctx.fillStyle = "#0c0203"; ctx.fillRect(0, 0, size, size);
    var g = ctx.createRadialGradient(256 * s, 256 * s, 20 * s, 256 * s, 256 * s, 340 * s);
    g.addColorStop(0, "#3a0f0a"); g.addColorStop(0.55, "#1c0605"); g.addColorStop(1, "#0c0203");
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    function path() {
      ctx.beginPath();
      ctx.moveTo(104 * s, 306 * s); ctx.lineTo(207 * s, 424 * s); ctx.lineTo(428 * s, 165 * s);
    }
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    path(); ctx.strokeStyle = "#47140d"; ctx.lineWidth = 64 * s; ctx.stroke();
    path(); ctx.strokeStyle = "#ff5a12"; ctx.lineWidth = 18 * s; ctx.shadowColor = "#ff4a00"; ctx.shadowBlur = 26 * s; ctx.stroke();
    path(); ctx.strokeStyle = "#ff7a1a"; ctx.lineWidth = 10 * s; ctx.shadowColor = "#ff8a20"; ctx.shadowBlur = 16 * s; ctx.stroke();
    path(); ctx.strokeStyle = "#ffd25a"; ctx.lineWidth = 3.5 * s; ctx.shadowColor = "#ffb030"; ctx.shadowBlur = 8 * s; ctx.stroke();
    ctx.shadowBlur = 0;
    return c.toDataURL("image/png");
  };
})();

var TRANSPORT_RATE_DEFAULT_SCHEDULE = {
  metroBus: [{ from: "2026-01-02", amount: 75 }, { from: "2027-01-02", amount: 84 }],
  mcd: [{ from: "2026-01-02", amount: 102 }, { from: "2027-01-02", amount: 116 }]
};
var EMPTY = { All: [], Notes: [], Vacations: [], Expenses: [], Buy: [] };
var appData = JSON.parse(localStorage.getItem("md_data") || "null") || JSON.parse(JSON.stringify(EMPTY));
["All", "Notes", "Vacations", "Expenses", "Buy"].forEach(function(k) { if (!Array.isArray(appData[k])) appData[k] = []; });

var GSHEET_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/1Q3pxjBuJb4SWcmJDjhC4Fx6vDIt_TP27/edit?usp=sharing&ouid=114663782516281276619&rtpof=true&sd=true";
var GSHEET_WRITE_URL = "https://script.google.com/macros/s/AKfycbyaumV9UK9tX33qLwVunD-2lL97TP426OoRVCj31CMgzshhrmxGCsOut8dDlsxxAjtrxw/exec";
var GSHEET_SHEET_NAME = "All";
var storedCfg = {};
try { storedCfg = JSON.parse(localStorage.getItem("md_cfg") || "{}") || {}; } catch (e) { storedCfg = {}; }
var GSHEET_EXPENSES_SHEET = "Expenses";
var GSHEET_EXPENSES_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/1s7WNkTulGzUjL1gar7yMggrf7OgJE1Ao/edit?usp=sharing&ouid=114663782516281276619&rtpof=true&sd=true";
var GSHEET_BUY_SHEET = "Buy";
var GSHEET_BUY_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/1N6maU51Dt24FokoyJYFBDNtHFCS2_iB7/edit?gid=738684742#gid=738684742";
var PUSH_WORKER_DEFAULT_URL = "https://my-business-push.2klonius.workers.dev";
var DEFAULT_EMP = "Лисовский Максим Сергеевич";
var appSettings = Object.assign({
  defEmp: DEFAULT_EMP, faceIdEnabled: false, faceIdCredId: "",
  pinHash: "", pinSalt: "", pinCredId: "", gsheetUrl: GSHEET_DEFAULT_URL, gsheetWriteUrl: GSHEET_WRITE_URL,
  gsheetExpensesUrl: GSHEET_EXPENSES_DEFAULT_URL, gsheetBuyUrl: GSHEET_BUY_DEFAULT_URL,
  syncAll: false, syncExpenses: false, syncBuy: false,
  accent: "orange", uiStyle: "glass", density: "normal",
  themeLightFrom: 7, themeDarkFrom: 18,
  schedFrom: 7, schedTo: 23,
  pushUrl: PUSH_WORKER_DEFAULT_URL, pushEnabled: false,
  dicts: { employees: [], categories: [], expenseTypes: [], buyPlaces: [], buyUnits: [] }
}, storedCfg);
appSettings.accent = "orange";
appSettings.uiStyle = "glass";
["syncAll", "syncExpenses", "syncBuy"].forEach(function(k) { appSettings[k] = appSettings[k] === true; });
if (["normal", "compact"].indexOf(appSettings.density) === -1) appSettings.density = "normal";
var __tl = Math.round(Number(appSettings.themeLightFrom)), __td = Math.round(Number(appSettings.themeDarkFrom));
appSettings.themeLightFrom = (isFinite(__tl) && __tl >= 0 && __tl <= 23) ? __tl : 7;
appSettings.themeDarkFrom = (isFinite(__td) && __td >= 0 && __td <= 23) ? __td : 18;
try { delete appSettings.bwMode; } catch (eBw) {}
var __sf = Math.round(Number(appSettings.schedFrom)), __st = Math.round(Number(appSettings.schedTo));
appSettings.schedFrom = (isFinite(__sf) && __sf >= 0 && __sf <= 23) ? __sf : 7;
appSettings.schedTo = (isFinite(__st) && __st >= 1 && __st <= 24) ? __st : 23;
if (appSettings.schedTo <= appSettings.schedFrom) { appSettings.schedFrom = 7; appSettings.schedTo = 23; }
if (!appSettings.dicts || typeof appSettings.dicts !== "object") appSettings.dicts = {};
["employees", "categories", "expenseTypes", "buyPlaces", "buyUnits"].forEach(function(k) { if (!Array.isArray(appSettings.dicts[k])) appSettings.dicts[k] = []; });
if (!appSettings.transportRates || typeof appSettings.transportRates !== "object") appSettings.transportRates = {};
(function seedTransportRates() {
  var seeded = false;
  ["metroBus", "mcd"].forEach(function(k) {
    if (!Array.isArray(appSettings.transportRates[k])) appSettings.transportRates[k] = [];
    if (!appSettings.transportRates[k].length) {
      appSettings.transportRates[k] = (TRANSPORT_RATE_DEFAULT_SCHEDULE[k] || []).map(function(x) { return { from: x.from, amount: x.amount }; });
      seeded = true;
    }
  });
  if (seeded) { try { localStorage.setItem("md_cfg", JSON.stringify(appSettings)); } catch (e) {} }
})();
if (appSettings.dataMode) { delete appSettings.dataMode; }
(function cleanupOldCfg() {
  var dirty = false;
  ["elUse", "elHost", "elClientId", "elClientSecret", "elTokenPath", "elSendUrl", "elRecvUrl", "proxyUrl", "exp", "host", "clientId", "clientSecret", "tokenPath", "sendUrl", "recvUrl", "xmas"].forEach(function(k) {
    if (k in appSettings) { delete appSettings[k]; dirty = true; }
  });
  if (!String(appSettings.defEmp || "").trim()) { appSettings.defEmp = DEFAULT_EMP; dirty = true; }
  if (!String(appSettings.gsheetUrl || "").trim()) { appSettings.gsheetUrl = GSHEET_DEFAULT_URL; dirty = true; }
  if (!String(appSettings.gsheetExpensesUrl || "").trim()) { appSettings.gsheetExpensesUrl = GSHEET_EXPENSES_DEFAULT_URL; dirty = true; }
  if (!String(appSettings.gsheetBuyUrl || "").trim()) { appSettings.gsheetBuyUrl = GSHEET_BUY_DEFAULT_URL; dirty = true; }
  var sheetMigrated = "";
  try { sheetMigrated = localStorage.getItem("md_urls_20261229") || ""; } catch (e) {}
  if (sheetMigrated !== "1") {
    var gu = String(appSettings.gsheetUrl || "");
    var eu = String(appSettings.gsheetExpensesUrl || "");
    if (!gu.trim() || gu.indexOf("1hXRZGjlVuXNvJiGWJBRxPyXjoZX4fsCU") !== -1) { appSettings.gsheetUrl = GSHEET_DEFAULT_URL; dirty = true; }
    if (!eu.trim() || eu.indexOf("15vWzQ2HtsjbAQ5imgv2Hyaz82PB6IvSo") !== -1) { appSettings.gsheetExpensesUrl = GSHEET_EXPENSES_DEFAULT_URL; dirty = true; }
    appSettings.syncAll = false; appSettings.syncExpenses = false; appSettings.syncBuy = false;
    dirty = true;
    try { localStorage.setItem("md_urls_20261229", "1"); } catch (e) {}
  }
  if (!String(appSettings.gsheetWriteUrl || "").trim() || !/^https:\/\/script\.google\.com\//i.test(String(appSettings.gsheetWriteUrl || "").trim())) {
    appSettings.gsheetWriteUrl = GSHEET_WRITE_URL; dirty = true;
  }
  if (!String(appSettings.pushUrl || "").trim()) { appSettings.pushUrl = PUSH_WORKER_DEFAULT_URL; dirty = true; }
  ["md_queue", "md_sync_state_Expenses", "md_sync_state_All", "md_sync_state_Notes", "md_sync_state_Vacations", "md_sync_last_Expenses", "md_sync_last_All", "md_sync_last_Notes", "md_sync_last_Vacations"].forEach(function(k) {
    try { localStorage.removeItem(k); } catch (e) {}
  });
  if (dirty) { try { localStorage.setItem("md_cfg", JSON.stringify(appSettings)); } catch (e) {} }
})();

var themeMode = localStorage.getItem("md_theme_mode") || "auto";
var currentTab = "Today", searchQuery = "", quickFilter = [];
var selectedSet = new Set(), collapsedGroups = new Set();
var modalCtx = { sh: null, idx: -1, isNew: false }, cardDirty = false;
var APP_VER = "20261232a";
var onlineMode = false, syncBusy = false, activeSyncPromise = null, bgSyncFailTs = 0;
var netWeak = false, netProbePromise = null, lastNetProbeAt = 0;

var ENUMS = {
  ПриоритетыДела: ["Высокий", "Средний", "Низкий"],
  СтатусыДела: ["Не начато", "В работе", "Выполнено", "Отменено"],
  СтатусыОтпуска: ["Черновик", "На согласовании", "Утвержден", "Отменен"],
  СтатусыПокупок: ["В работе", "Завершен", "Отменен"]
};

var FIELDS_MAP = {
  All: ["ТекстДела", "ДатаВыполнения", "ДатаОкончания", "Категория", "Исполнитель", "Приоритет", "СтатусДела", "Повтор"],
  Notes: ["ТекстЗаписи", "Период"],
  Vacations: ["Сотрудник", "ДатаНачала", "ДатаОкончания", "КоличествоДней", "Статус", "Комментарий"],
  Expenses: ["Содержание", "Дата", "Сумма", "Номер", "ВидРасхода"],
  Buy: ["Название", "Дата", "Статус"]
};
var OPS = [
  { id: "contains", name: "Содержит" }, { id: "not_contains", name: "Не содержит" },
  { id: "eq", name: "Равно (=)" }, { id: "neq", name: "Не равно (≠)" },
  { id: "gt", name: "Больше (>)" }, { id: "gte", name: "Больше или равно (≥)" },
  { id: "lt", name: "Меньше (<)" }, { id: "lte", name: "Меньше или равно (≤)" }
];
var DEFAULT_FILTERS = {
  All: { type: "group", op: "AND", children: [
    { type: "rule", field: "СтатусДела", op: "neq", val: "Выполнено" },
    { type: "rule", field: "СтатусДела", op: "neq", val: "Отменено" }
  ]},
  Notes: { type: "group", op: "AND", children: [] },
  Vacations: { type: "group", op: "AND", children: [] },
  Expenses: { type: "group", op: "AND", children: [] },
  Buy: { type: "group", op: "AND", children: [
    { type: "rule", field: "Статус", op: "neq", val: "Завершен" },
    { type: "rule", field: "Статус", op: "neq", val: "Отменен" }
  ]}
};
var DEFAULT_SORTS = {
  All: [{ field: "ДатаВыполнения", dir: "asc" }, { field: "Приоритет", dir: "asc" }],
  Notes: [{ field: "Период", dir: "desc" }],
  Vacations: [{ field: "ДатаНачала", dir: "asc" }],
  Expenses: [{ field: "Дата", dir: "desc" }],
  Buy: [{ field: "Дата", dir: "desc" }]
};
var filterTree = JSON.parse(localStorage.getItem("md_flt") || "null") || JSON.parse(JSON.stringify(DEFAULT_FILTERS));
var sortRules = JSON.parse(localStorage.getItem("md_srt") || "null") || JSON.parse(JSON.stringify(DEFAULT_SORTS));
if (localStorage.getItem("md_flt_ver") !== "20261220r") {
  filterTree = JSON.parse(JSON.stringify(DEFAULT_FILTERS));
  sortRules = JSON.parse(JSON.stringify(DEFAULT_SORTS));
  try { localStorage.setItem("md_flt_ver", "20261220r"); localStorage.setItem("md_flt", JSON.stringify(filterTree)); localStorage.setItem("md_srt", JSON.stringify(sortRules)); } catch (e) {}
}
["All", "Notes", "Vacations", "Expenses", "Buy"].forEach(function(k) {
  if (!filterTree[k]) filterTree[k] = JSON.parse(JSON.stringify(DEFAULT_FILTERS[k]));
  if (!sortRules[k]) sortRules[k] = JSON.parse(JSON.stringify(DEFAULT_SORTS[k]));
});
if (localStorage.getItem("md_buy_flt_ver") !== "20261220j") {
  filterTree.Buy = JSON.parse(JSON.stringify(DEFAULT_FILTERS.Buy));
  try { localStorage.setItem("md_buy_flt_ver", "20261220j"); localStorage.setItem("md_flt", JSON.stringify(filterTree)); } catch (e) {}
}
if (sortRules.Buy && sortRules.Buy.length === 1 && sortRules.Buy[0].field === "Дата") sortRules.Buy[0].dir = "desc";
var MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
var DAYS_RU = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

var SYNC_HISTORY_KEY = "md_sync_history";
function readSyncHistory() {
  try { var h = JSON.parse(localStorage.getItem(SYNC_HISTORY_KEY) || "[]"); return Array.isArray(h) ? h : []; } catch (e) { return []; }
}
function pushSyncHistory(kind, ok, text) {
  try {
    var h = readSyncHistory();
    h.unshift({ t: Date.now(), kind: kind || "sync", ok: ok !== false, text: String(text || "").slice(0, 220) });
    if (h.length > 40) h = h.slice(0, 40);
    localStorage.setItem(SYNC_HISTORY_KEY, JSON.stringify(h));
    if (typeof window !== "undefined" && typeof window.refreshSyncHistoryUI === "function") { try { window.refreshSyncHistoryUI(); } catch (e2) {} }
  } catch (e) {}
}
function saveSt() {
  localStorage.setItem("md_data", JSON.stringify(appData));
  localStorage.setItem("md_upd", fmtRuDT(getTZNow()));
  localStorage.setItem("md_upd_ts", String(Date.now()));
  if (appSettings.pushEnabled && typeof schedulePushSync === "function") schedulePushSync();
  if (typeof scheduleIdbSnapshot === "function") { try { scheduleIdbSnapshot(); } catch (e) {} }
}
function saveCfg() {
  localStorage.setItem("md_cfg", JSON.stringify(appSettings));
  localStorage.setItem("md_flt", JSON.stringify(filterTree));
  localStorage.setItem("md_srt", JSON.stringify(sortRules));
}
var CACHE_LOCK_MS = 2 * 60 * 60 * 1000, lastStaleLockAt = 0;
if (!localStorage.getItem("md_upd_ts") && !localStorage.getItem("md_sync_ts")) localStorage.setItem("md_upd_ts", String(Date.now()));
function cacheLastTs() {
  var s = Number(localStorage.getItem("md_sync_ts") || 0);
  if (s) return s;
  var u = Number(localStorage.getItem("md_upd_ts") || 0);
  if (u) return u;
  var d = parseRuDate(localStorage.getItem("md_upd") || "");
  return d ? d.getTime() : 0;
}
function cacheIsStale() {
  var t = cacheLastTs();
  return !t || (Date.now() - t) > CACHE_LOCK_MS;
}
function enforceStaleLock() {
  if (!cacheIsStale() || Date.now() - lastStaleLockAt < 30 * 60 * 1000) return;
  var ov = document.getElementById("lockOverlay");
  if (ov && ov.classList.contains("show")) return;
  if (document.body.classList.contains("modal-open")) { try { closeModal(true); } catch (e) {} }
  lastStaleLockAt = Date.now();
  LOCK.busy = false; LOCK.input = "";
  initLockScreen();
}
function getTZNow() {
  return new Date();
}
/* ---------- Ежедневные входы в приложение ---------- */
var VISITS_KEY = "md_visits";
function mdTZDateKey(ts) {
  var z = new Date(ts);
  return z.getFullYear() + "-" + pad2(z.getMonth() + 1) + "-" + pad2(z.getDate());
}
function mdReadVisits() {
  try {
    var a = JSON.parse(localStorage.getItem(VISITS_KEY) || "[]");
    return Array.isArray(a) ? a.filter(function(x) { return typeof x === "number" && isFinite(x); }) : [];
  } catch (e) { return []; }
}
function mdWriteVisits(a) {
  try { localStorage.setItem(VISITS_KEY, JSON.stringify(a || [])); } catch (e) {}
}
function mdRecordVisit(ts) {
  ts = typeof ts === "number" ? ts : Date.now();
  var key = mdTZDateKey(ts), arr = mdReadVisits(), has = false;
  for (var i = arr.length - 1; i >= 0; i--) { if (mdTZDateKey(arr[i]) === key) { has = true; break; } }
  if (has) return false;
  arr.push(ts);
  arr.sort(function(a, b) { return a - b; });
  if (arr.length > 400) arr = arr.slice(arr.length - 400);
  mdWriteVisits(arr);
  return true;
}
function mdVisitInfo() {
  mdRecordVisit();
  var now = getTZNow(), set = {};
  mdReadVisits().forEach(function(ts) { set[mdTZDateKey(ts)] = 1; });
  var todayKey = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
  set[todayKey] = 1;
  function keyAt(off) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  var days = [];
  for (var off = -6; off <= 0; off++) {
    var dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off), k = keyAt(off);
    days.push({ key: k, visited: !!set[k], isFuture: false, isToday: off === 0, date: dd });
  }
  var streak = 0, cur = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (streak < 400) {
    var kk = cur.getFullYear() + "-" + pad2(cur.getMonth() + 1) + "-" + pad2(cur.getDate());
    if (!set[kk]) break;
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return { days: days, streak: streak, todayKey: todayKey };
}
/* ---------- Тарифы транспорта: суммы с датой начала действия ---------- */
function transportRateDefault(key, dateStr) {
  var list = TRANSPORT_RATE_DEFAULT_SCHEDULE[key] || [];
  if (!list.length) return 0;
  var d = parseRuDate(dateStr) || getTZNow();
  var dk = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  var val = list[0].amount;
  for (var i = 0; i < list.length; i++) if (list[i].from <= dk) val = list[i].amount;
  return val;
}
function getTransportRates(key) {
  var raw = (appSettings.transportRates && Array.isArray(appSettings.transportRates[key])) ? appSettings.transportRates[key] : [];
  var map = {};
  raw.forEach(function(x) {
    if (!x) return;
    var from = String(x.from || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return;
    var amount = round2(expNum(x.amount));
    if (!(amount > 0)) return;
    map[from] = amount;
  });
  return Object.keys(map).sort().map(function(from) { return { from: from, amount: map[from] }; });
}
function transportRateFor(key, dateStr) {
  var def = transportRateDefault(key, dateStr);
  var list = getTransportRates(key);
  if (!list.length) return def;
  var d = parseRuDate(dateStr) || getTZNow();
  var dk = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  var val = null;
  for (var i = 0; i < list.length; i++) if (list[i].from <= dk) val = list[i].amount;
  return val !== null ? val : def;
}
function saveTransportRate(key, amount, from) {
  if (key !== "metroBus" && key !== "mcd") return false;
  amount = round2(expNum(amount));
  from = String(from || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !(amount > 0)) return false;
  if (!appSettings.transportRates || typeof appSettings.transportRates !== "object") appSettings.transportRates = {};
  var list = getTransportRates(key), found = false;
  for (var i = 0; i < list.length; i++) {
    if (list[i].from === from) { list[i].amount = amount; found = true; }
  }
  if (!found) list.push({ from: from, amount: amount });
  list.sort(function(a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
  appSettings.transportRates[key] = list;
  saveCfg();
  return true;
}
function deleteTransportRate(key, from) {
  if (key !== "metroBus" && key !== "mcd") return;
  if (!appSettings.transportRates || typeof appSettings.transportRates !== "object") return;
  appSettings.transportRates[key] = getTransportRates(key).filter(function(x) { return x.from !== String(from || ""); });
  saveCfg();
}
function resolveEffectiveTheme() {
  if (themeMode === "light" || themeMode === "dark") return themeMode;
  var h = getTZNow().getHours();
  var lf = Number(appSettings.themeLightFrom), df = Number(appSettings.themeDarkFrom);
  if (!isFinite(lf)) lf = 7;
  if (!isFinite(df)) df = 18;
  var isLight = (lf < df) ? (h >= lf && h < df) : (h >= lf || h < df);
  return isLight ? "light" : "dark";
}
function applyUiPrefs() {
  var root = document.documentElement;
  root.setAttribute("data-accent", appSettings.accent || "orange");
  root.setAttribute("data-ui", appSettings.uiStyle || "glass");
  root.setAttribute("data-density", appSettings.density || "normal");
}
function applyDayAccent(eff) {
  try {
    eff = eff || resolveEffectiveTheme();
    var h = getTZNow().getHours();
    var band = h < 6 ? "night" : h < 10 ? "morning" : h < 16 ? "day" : h < 20 ? "evening" : "night";
    var dark = {
      night:   { acc: "#FF9B52", accS: "rgba(255,155,82,0.20)", glow: "rgba(255,155,82,0.48)", ci: "rgba(255,194,126,0.34)", cs: "rgba(168,208,234,0.14)" },
      morning: { acc: "#FF9A4A", accS: "rgba(255,154,74,0.22)", glow: "rgba(255,154,74,0.52)", ci: "rgba(255,194,126,0.36)", cs: "rgba(168,208,234,0.15)" },
      day:     { acc: "#F58B3F", accS: "rgba(245,139,63,0.22)", glow: "rgba(245,139,63,0.52)", ci: "rgba(255,194,126,0.36)", cs: "rgba(168,208,234,0.15)" },
      evening: { acc: "#F2823B", accS: "rgba(242,130,59,0.22)", glow: "rgba(242,130,59,0.52)", ci: "rgba(255,194,126,0.34)", cs: "rgba(168,208,234,0.14)" }
    };
    var light = {
      night:   { acc: "#D66B26", accS: "rgba(245,139,63,0.15)", glow: "rgba(245,139,63,0.36)", ci: "rgba(255,194,126,0.42)", cs: "rgba(168,208,234,0.20)" },
      morning: { acc: "#DE742B", accS: "rgba(245,139,63,0.16)", glow: "rgba(245,139,63,0.38)", ci: "rgba(255,194,126,0.44)", cs: "rgba(168,208,234,0.22)" },
      day:     { acc: "#E67A30", accS: "rgba(245,139,63,0.16)", glow: "rgba(245,139,63,0.38)", ci: "rgba(255,194,126,0.44)", cs: "rgba(168,208,234,0.22)" },
      evening: { acc: "#D96E2A", accS: "rgba(245,139,63,0.15)", glow: "rgba(245,139,63,0.36)", ci: "rgba(255,194,126,0.42)", cs: "rgba(168,208,234,0.20)" }
    };
    var pal = (eff === "light" ? light : dark)[band] || (eff === "light" ? light.day : dark.day);
    var palettes = {
      blue: eff === "light"
        ? { acc: "#1769d2", accS: "rgba(23,105,210,.15)", glow: "rgba(23,105,210,.4)", ci: "rgba(56,139,255,.26)", cs: "rgba(56,139,255,.11)" }
        : { acc: "#4da3ff", accS: "rgba(77,163,255,.2)", glow: "rgba(77,163,255,.52)", ci: "rgba(77,163,255,.32)", cs: "rgba(77,163,255,.12)" },
      gold: eff === "light"
        ? { acc: "#a66a00", accS: "rgba(166,106,0,.15)", glow: "rgba(166,106,0,.4)", ci: "rgba(222,174,67,.29)", cs: "rgba(222,174,67,.11)" }
        : { acc: "#e4b84f", accS: "rgba(228,184,79,.19)", glow: "rgba(228,184,79,.5)", ci: "rgba(228,184,79,.32)", cs: "rgba(228,184,79,.12)" }
    };
    if (palettes[appSettings.accent]) pal = palettes[appSettings.accent];
    var root = document.documentElement;
    root.setAttribute("data-daypart", band);
    root.style.setProperty("--acc", pal.acc);
    root.style.setProperty("--acc-s", pal.accS);
    root.style.setProperty("--acc-glow", pal.glow);
    root.style.setProperty("--acc-txt", "#ffffff");
    root.style.setProperty("--md-cloud-ink", pal.ci);
    root.style.setProperty("--md-cloud-soft", pal.cs);
  } catch (e) {}
}
function applyThemeDynamic(showMsg) {
  var eff = resolveEffectiveTheme();
  document.documentElement.setAttribute("data-theme", eff);
  document.documentElement.classList.remove("bw");
  applyUiPrefs();
  applyDayAccent(eff);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", eff === "light" ? "#ffffff" : "#000000");
  if (showMsg) showToast("Тема: " + (themeMode === "auto" ? "Авто (" + (eff === "light" ? "светлая" : "тёмная") + ")" : (eff === "light" ? "Светлая" : "Тёмная")));
}
function setAccentMode(a) {
  appSettings.accent = "orange"; saveCfg(); applyUiPrefs();
  if (typeof applyThemeDynamic === "function") applyThemeDynamic(false);
  if (currentTab === "Settings" && typeof renderCurrentTab === "function") renderCurrentTab();
}
function setUiStyle(s) {
  appSettings.uiStyle = "glass"; saveCfg(); applyUiPrefs();
  if (currentTab === "Settings" && typeof renderCurrentTab === "function") renderCurrentTab();
}
function setDensityMode(d) {
  appSettings.density = "normal"; saveCfg(); applyUiPrefs();
  if (currentTab === "Settings" && typeof renderCurrentTab === "function") renderCurrentTab();
}
function setThemeMode(m) {
  themeMode = m; localStorage.setItem("md_theme_mode", m);
  applyThemeDynamic(true);
  if (currentTab === "Settings") renderCurrentTab();
}
function setThemeLightFrom(v) {
  var h = Math.round(Number(v));
  if (!isFinite(h) || h < 0 || h > 23) h = 7;
  appSettings.themeLightFrom = h;
  saveCfg();
  applyThemeDynamic(false);
  showToast("Светлая тема с " + pad2(h) + ":00");
}
function setThemeDarkFrom(v) {
  var h = Math.round(Number(v));
  if (!isFinite(h) || h < 0 || h > 23) h = 18;
  appSettings.themeDarkFrom = h;
  saveCfg();
  applyThemeDynamic(false);
  showToast("Тёмная тема с " + pad2(h) + ":00");
}
function setSchedFrom(v) {
  var h = Math.round(Number(v)); if (!isFinite(h) || h < 0 || h > 23) h = 7;
  appSettings.schedFrom = h;
  if (appSettings.schedTo <= h) appSettings.schedTo = Math.min(24, h + 1);
  saveCfg(); showToast("Расписание с " + pad2(h) + ":00");
  if (currentTab === "Settings" && typeof renderCurrentTab === "function") renderCurrentTab();
}
function setSchedTo(v) {
  var h = Math.round(Number(v)); if (!isFinite(h) || h < 1 || h > 24) h = 23;
  appSettings.schedTo = h;
  if (appSettings.schedFrom >= h) appSettings.schedFrom = Math.max(0, h - 1);
  saveCfg(); showToast("Расписание до " + pad2(h) + ":00");
  if (currentTab === "Settings" && typeof renderCurrentTab === "function") renderCurrentTab();
}
function pad2(n) { return n < 10 ? "0" + n : String(n); }
function esc(s) { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function genUUID() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
function linkify(s) {
  return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" onclick="event.stopPropagation()">$1</a>');
}
function showToast(msg) {
  var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._tm); t._tm = setTimeout(function() { t.classList.remove("show"); }, 2300);
}
function parseRuDate(s) {
  if (!s) return null;
  if (s instanceof Date) return isNaN(s) ? null : s;
  var str = String(s).trim();
  var iso = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], +(iso[4] || 0), +(iso[5] || 0), +(iso[6] || 0));
  var ru = str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (ru) return new Date(+ru[3], +ru[2] - 1, +ru[1], +(ru[4] || 0), +(ru[5] || 0), +(ru[6] || 0));
  var d = new Date(str); return isNaN(d) ? null : d;
}
function fmtRuDT(d) {
  if (!d) return "";
  return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + " " + d.getHours() + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
}
function fmtDate(s, withTime) {
  var d = parseRuDate(s); if (!d) return String(s || "Без даты");
  var base = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear();
  if (withTime && (d.getHours() || d.getMinutes())) base += " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  return base;
}
function toInDT(s) {
  var d = parseRuDate(s) || getTZNow();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
}
function fromInDT(v) {
  if (!v) return fmtRuDT(getTZNow());
  var p = v.split("T"), d = p[0].split("-");
  return d[2] + "." + d[1] + "." + d[0] + " " + (p[1] || "00:00") + ":00";
}
function toInD(s) {
  var d = parseRuDate(s) || getTZNow();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
function fromInD(v) {
  if (!v) return "";
  var d = v.split("-"); return d[2] + "." + d[1] + "." + d[0] + " 0:00:00";
}
function b64ToBuf(b64) {
  var bin = atob(b64), arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
}
function bufToB64(buf) {
  var arr = new Uint8Array(buf), s = "";
  for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s);
}

/* ---------- Безопасность: Face ID + код-пароль ---------- */
var LOCK = { input: "", setupStage: 0, firstPin: "", busy: false, unlockTimer: null, pinVisible: false, faceAttempted: false, faceInFlight: false, faceTimer: null, faceAutoShown: false, faceWaitVisible: false };
function simpleHash(str) {
  var h1 = 0xdeadbeef ^ str.length, h2 = 0x41c6ce57 ^ str.length;
  for (var i = 0; i < str.length; i++) {
    var ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, "0");
}
function hashPin(pin, salt, credId) { return simpleHash(salt + "|" + (credId || "") + "|" + pin + "|moidela"); }
function hasPin() { return !!(appSettings.pinHash && appSettings.pinSalt); }
function hasFace() { return !!(appSettings.faceIdEnabled && appSettings.faceIdCredId); }
function setPinCode(pin) {
  var salt = genUUID();
  appSettings.pinSalt = salt;
  appSettings.pinCredId = hasFace() ? appSettings.faceIdCredId : "";
  appSettings.pinHash = hashPin(pin, salt, appSettings.pinCredId);
  saveCfg();
}
function checkPinCode(pin) {
  if (!hasPin()) return false;
  return hashPin(pin, appSettings.pinSalt, appSettings.pinCredId || "") === appSettings.pinHash;
}
function setLockMsg(text, isErr) {
  var m = document.getElementById("lockMsg"); if (!m) return;
  m.textContent = text || ""; m.style.color = isErr === false ? "var(--ok)" : "var(--err)";
  if (document.documentElement.classList.contains("lock-open") && typeof requestAnimationFrame === "function") requestAnimationFrame(fitLockScale);
}
function updateLockUI() {
  var sub = document.getElementById("lockSubText"), dots = document.getElementById("pinDots"), face = document.getElementById("btnFace");
  if (!sub || !dots) return;
  var pa = document.getElementById("pinArea"), box = document.getElementById("lockBox"), pinBtn = document.getElementById("pinFallbackBtn"), or = document.getElementById("lockOr");
  var has = hasPin();
  var biometricAvailable = !!(window.PublicKeyCredential && navigator.credentials && hasFace());
  if (face) {
    face.style.display = biometricAvailable ? "inline-flex" : "none";
    face.disabled = LOCK.busy;
    face.classList.toggle("face-ready", biometricAvailable);
  }
  if (box) {
    box.classList.toggle("face-first", biometricAvailable);
    box.classList.toggle("pin-visible", !!LOCK.pinVisible || !biometricAvailable);
    box.classList.toggle("face-unavailable", !biometricAvailable);
  }
  if (pa) pa.classList.toggle("show", !!LOCK.pinVisible || !biometricAvailable);
  if (pinBtn) pinBtn.style.display = biometricAvailable && !LOCK.pinVisible ? "inline-flex" : "none";
  if (or) or.style.display = biometricAvailable && LOCK.pinVisible ? "flex" : "none";
  if (!has) {
    sub.textContent = LOCK.setupStage === 2 ? "Повторите новый код-пароль" : LOCK.setupStage === 1 ? "Придумайте резервный код-пароль" : "Сначала настройте резервный код-пароль";
    if (pinBtn) pinBtn.textContent = "Создать резервный код-пароль";
  } else if (biometricAvailable) {
    if (LOCK.faceAttempted && !LOCK.busy) sub.textContent = "Face ID не прошёл — попробуйте ещё раз или используйте резервный код";
    else sub.textContent = "Быстрый и защищённый вход на этом устройстве";
    var faceText = document.getElementById("btnFaceText");
    if (faceText) faceText.textContent = LOCK.busy ? "Проверяем биометрию…" : (LOCK.faceAttempted ? "Повторить Face ID" : "Продолжить с Face ID");
    if (pinBtn) pinBtn.textContent = "Использовать код-пароль";
  } else {
    sub.textContent = has ? "Введите резервный код-пароль из 4 цифр" : "Придумайте резервный код-пароль из 4 цифр";
  }
  var caption = document.getElementById("pinCaption");
  if (caption) caption.textContent = has ? "Резервный код-пароль" : (LOCK.setupStage === 2 ? "Повторите код-пароль" : "Создайте резервный код-пароль");
  var n = LOCK.input.length;
  dots.querySelectorAll("i").forEach(function(d, i) { d.classList.toggle("on", i < n); });
  if (document.documentElement.classList.contains("lock-open") && typeof requestAnimationFrame === "function") requestAnimationFrame(fitLockScale);
}
function togglePinFallback() {
  if (LOCK.busy) return;
  LOCK.pinVisible = !LOCK.pinVisible;
  LOCK.input = "";
  setLockMsg("");
  updateLockUI();
  requestAnimationFrame(fitLockScale);
}
function lockShake() {
  var box = document.getElementById("lockBox"); if (!box) return;
  box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
  setTimeout(function() { box.classList.remove("shake"); }, 420);
}
function fitLockScale() {
  var ov = document.getElementById("lockOverlay"), box = document.getElementById("lockBox"), fit = document.getElementById("lockFit");
  if (!box || !fit || (ov && !ov.classList.contains("show"))) return;
  fit.style.transform = "";
  var cs = getComputedStyle(box);
  var padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0,
      padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
  var viewW = (ov && ov.clientWidth) || box.clientWidth || window.innerWidth || 0;
  var viewH = (ov && ov.clientHeight) || box.clientHeight || window.innerHeight || 0;
  var boxW = Math.min(box.clientWidth || viewW, viewW || box.clientWidth || 0);
  var boxH = Math.min(box.clientHeight || viewH, viewH || box.clientHeight || 0);
  var availW = Math.max(60, boxW - padL - padR);
  var availH = Math.max(60, boxH - padT - padB);
  var natW = Math.max(1, fit.scrollWidth || fit.offsetWidth || 1);
  var natH = Math.max(1, fit.scrollHeight || fit.offsetHeight || 1);
  var rawScale = Math.min(1, availW / natW, availH / natH);
  if (!isFinite(rawScale) || rawScale <= 0) rawScale = 1;
  fit.style.transformOrigin = "center center";
  if (rawScale < 0.999) fit.style.transform = "scale(" + rawScale.toFixed(4) + ")";
  box.style.overflowY = "hidden";
}
function initLockScreen() {
  if (LOCK.faceInFlight) return;
  var aeLock = document.activeElement;
  if (aeLock && aeLock.blur && aeLock !== document.body) { try { aeLock.blur(); } catch (e) {} }
  LOCK.input = ""; LOCK.firstPin = ""; LOCK.busy = false; LOCK.setupStage = hasPin() ? 0 : 1; LOCK.pinVisible = false; LOCK.faceAttempted = false;
  var ov = document.getElementById("lockOverlay"), box = document.getElementById("lockBox"), chk = document.getElementById("lockCheck");
  if (box) box.classList.remove("unlocked", "shake");
  if (chk) chk.classList.remove("show");
  if (document.getElementById("btnFace")) document.getElementById("btnFace").classList.remove("scanning");
  if (ov) { ov.classList.remove("hide-out"); ov.classList.add("show"); }
  document.documentElement.classList.add("lock-open");
  setLockMsg("");
  updateLockUI();
  requestAnimationFrame(fitLockScale);
  setTimeout(fitLockScale, 60);
  setTimeout(fitLockScale, 250);
  if (!window.__lockFitBound) {
    window.__lockFitBound = true;
    var refitLock = function() {
      var ovL = document.getElementById("lockOverlay");
      if (ovL && ovL.classList.contains("show")) fitLockScale();
    };
    window.addEventListener("resize", refitLock);
    window.addEventListener("orientationchange", function() { setTimeout(refitLock, 160); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", refitLock);
      window.visualViewport.addEventListener("scroll", refitLock);
    }
  }
  if (hasFace() && window.PublicKeyCredential && !LOCK.faceAutoShown && !LOCK.faceWaitVisible) {
    if (document.visibilityState && document.visibilityState !== "visible") {
      LOCK.faceWaitVisible = true;
    } else {
      LOCK.faceAutoShown = true;
      if (LOCK.faceTimer) { clearTimeout(LOCK.faceTimer); LOCK.faceTimer = null; }
      LOCK.faceTimer = setTimeout(function() {
        LOCK.faceTimer = null;
        if (!LOCK.busy && !LOCK.faceAttempted && !LOCK.faceInFlight) verifyFaceID();
      }, 160);
    }
  }
}
document.addEventListener("visibilitychange", function() {
  if (document.visibilityState !== "visible" || !LOCK.faceWaitVisible) return;
  LOCK.faceWaitVisible = false;
  var ov = document.getElementById("lockOverlay");
  if (!ov || !ov.classList.contains("show")) return;
  if (LOCK.faceAutoShown || LOCK.faceInFlight || LOCK.busy || LOCK.faceAttempted) return;
  if (!hasFace() || !window.PublicKeyCredential) return;
  LOCK.faceAutoShown = true;
  if (LOCK.faceTimer) clearTimeout(LOCK.faceTimer);
  LOCK.faceTimer = setTimeout(function() {
    LOCK.faceTimer = null;
    if (!LOCK.busy && !LOCK.faceAttempted && !LOCK.faceInFlight) verifyFaceID();
  }, 160);
});
function pinPress(d) {
  if (LOCK.busy) return;
  if (LOCK.input.length >= 4) return;
  LOCK.input += String(d);
  if (navigator.vibrate) navigator.vibrate(6);
  setLockMsg("");
  updateLockUI();
  if (LOCK.input.length === 4) {
    var pin = LOCK.input;
    setTimeout(function() {
      if (!hasPin()) {
        if (LOCK.setupStage === 1) {
          LOCK.firstPin = pin; LOCK.input = ""; LOCK.setupStage = 2;
          setLockMsg("Повторите код-пароль", false); updateLockUI();
        } else {
          if (pin === LOCK.firstPin) {
            setPinCode(pin); LOCK.setupStage = 0; LOCK.input = ""; LOCK.firstPin = "";
            updateLockUI(); setLockMsg("Код-пароль установлен", false); unlockWithAnim("pin");
          } else {
            LOCK.input = ""; LOCK.firstPin = ""; LOCK.setupStage = 1;
            lockShake(); setLockMsg("Коды не совпали. Придумайте код-пароль заново", true); updateLockUI();
          }
        }
      } else if (checkPinCode(pin)) {
        LOCK.input = ""; updateLockUI(); unlockWithAnim("pin");
      } else {
        LOCK.input = ""; updateLockUI(); lockShake();
        setLockMsg("Неверный код-пароль", true);
        if (navigator.vibrate) navigator.vibrate(60);
      }
    }, 130);
  }
}
function pinBackspace() { if (LOCK.busy) return; LOCK.input = LOCK.input.slice(0, -1); setLockMsg(""); updateLockUI(); }
function pinClear() { if (LOCK.busy) return; LOCK.input = ""; setLockMsg(""); updateLockUI(); }
function mdEnsureVeil() {
  var v = document.getElementById("mdVeil");
  if (!v) { v = document.createElement("div"); v.id = "mdVeil"; v.className = "md-veil"; v.setAttribute("aria-hidden", "true"); document.body.appendChild(v); }
  return v;
}
function mdReduceMotion() {
  try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
}
var mdBlackoutTimer = 0;
function mdBlackout(after) {
  if (typeof after !== "function") return;
  try { after(); } catch (e) { setTimeout(function() { throw e; }, 0); }
}
window.mdBlackout = mdBlackout;
function mdVeilSwitch(cb) {
  if (cb) cb();
}
function startListEnter(ma, fromBlack) {
  if (!ma) return;
  ma.classList.add("revealed");
  try { window.scrollTo(0, 0); } catch (e) {}
  function begin() {
    ma.classList.remove("list-shown");
    ma.classList.add("list-enter");
    var aw = ma.querySelector(".app-wrap"), done = false;
    function finish() {
      if (done) return; done = true;
      ma.classList.remove("list-enter"); ma.classList.add("list-shown");
    }
    if (aw) aw.addEventListener("animationend", finish, { once: true });
    setTimeout(finish, 920);
  }
  if (fromBlack) mdVeilSwitch(begin); else begin();
}
var mdRevealCleanupTimer = 0;
function startSequentialReveal(ma) {
  if (!ma) return;
  ma.classList.remove("list-enter");
  ma.classList.add("list-shown");
  var nodes = [];
  var hdr = document.getElementById("appHdr"); if (hdr) nodes.push(hdr);
  var area = document.getElementById("contentArea");
  if (area) {
    Array.prototype.forEach.call(area.children, function(ch) {
      if (ch.classList && ch.classList.contains("today-bento")) {
        Array.prototype.forEach.call(ch.children, function(x) { nodes.push(x); });
      } else if (ch.classList && ch.classList.contains("grid") && ch.children.length && ch.children.length <= 40) {
        Array.prototype.forEach.call(ch.children, function(x) { nodes.push(x); });
      } else nodes.push(ch);
    });
  }
  var dock = document.getElementById("dock"); if (dock) nodes.push(dock);
  nodes = nodes.filter(function(n) { return n && n.nodeType === 1; });
  if (!nodes.length) return;
  nodes.forEach(function(n) {
    n.classList.remove("md-reveal-item");
    n.style.removeProperty("--md-rv-i");
  });
  void ma.offsetWidth;
  nodes.forEach(function(n, i) {
    n.style.setProperty("--md-rv-i", String(i));
    n.classList.add("md-reveal-item");
  });
  clearTimeout(mdRevealCleanupTimer);
  mdRevealCleanupTimer = setTimeout(function() {
    nodes.forEach(function(n) {
      n.classList.remove("md-reveal-item");
      n.style.removeProperty("--md-rv-i");
    });
  }, 650 + nodes.length * 60);
}
function unlockWithAnim(method) {
  LOCK.busy = true;
  lastStaleLockAt = Date.now();
  var box = document.getElementById("lockBox"), chk = document.getElementById("lockCheck"), sub = document.getElementById("lockSubText");
  if (box) box.classList.add("unlocked");
  if (chk) chk.classList.remove("show");
  if (sub) sub.textContent = "";
  setLockMsg("");
  if (navigator.vibrate) navigator.vibrate(10);
  var veil = document.getElementById("mdVeil");
  if (veil) {
    veil.classList.remove("on");
    veil.classList.add("md-unlock-veil");
    void veil.offsetWidth;
    veil.classList.add("on");
  }
  clearTimeout(LOCK.unlockTimer);
  LOCK.unlockTimer = setTimeout(function() {
    var ov = document.getElementById("lockOverlay"), ma = document.getElementById("mainApp");
    if (ov) { ov.classList.remove("show"); ov.classList.add("hide-out"); }
    document.documentElement.classList.remove("lock-open");
    if (box) box.classList.remove("unlocked");
    setTimeout(function() {
      startSequentialReveal(ma);
      if (veil) veil.classList.remove("on");
    }, 60);
    setTimeout(function() {
      if (veil) veil.classList.remove("md-unlock-veil");
      if (ov) ov.classList.remove("hide-out");
      LOCK.busy = false;
      LOCK.faceAutoShown = false; LOCK.faceWaitVisible = false;
      tryOpenPendingReminder();
      mdFlushUnlockWaiters();
    }, 760);
  }, 460);
}
function unlockApp() {
  var ov = document.getElementById("lockOverlay"), ma = document.getElementById("mainApp");
  lastStaleLockAt = Date.now();
  if (ov) ov.classList.remove("show", "hide-out");
  document.documentElement.classList.remove("lock-open");
  startListEnter(ma, true);
  LOCK.busy = false;
  LOCK.faceAutoShown = false; LOCK.faceWaitVisible = false;
  tryOpenPendingReminder();
  mdFlushUnlockWaiters();
}
var mdUnlockWaiters = [];
function mdIsLocked() {
  var ov = document.getElementById("lockOverlay");
  return !!(typeof LOCK !== "undefined" && LOCK.busy) || !!(ov && ov.classList.contains("show")) || !!(document.documentElement && document.documentElement.classList.contains("lock-open"));
}
function mdAfterUnlock(fn) {
  if (typeof fn !== "function") return;
  if (!mdIsLocked()) { setTimeout(fn, 0); return; }
  mdUnlockWaiters.push(fn);
}
function mdFlushUnlockWaiters() {
  if (mdIsLocked()) return;
  var list = mdUnlockWaiters.splice(0, mdUnlockWaiters.length);
  list.forEach(function(fn) { setTimeout(function() { try { fn(); } catch (e) {} }, 0); });
}
var pendingReminderTarget = null;
function findReminderById(kind, id) {
  var arr = (appData && appData[kind || "All"]) || [];
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === String(id)) return arr[i];
  return null;
}
function markReminderOpened(kind, id) {
  kind = kind === "Buy" ? "Buy" : "All";
  var it = findReminderById(kind, id);
  if (!it) return null;
  if (it.Напоминание && !it.НапоминаниеОтправлено) {
    it.НапоминаниеОтправлено = true;
    try { saveSt(); } catch (e) {}
    if (typeof queueSheetUpsert === "function") { try { queueSheetUpsert(kind, it); } catch (e) {} }
    if (typeof updateReminderBadge === "function") { try { updateReminderBadge(); } catch (e) {} }
    if (typeof renderQuickBar === "function" && typeof currentTab !== "undefined" && (currentTab === "All" || currentTab === "Buy" || currentTab === "Today")) { try { renderQuickBar(); } catch (e) {} }
  }
  return it;
}
function requestOpenReminder(kind, id) {
  if (!id) return;
  kind = kind === "Buy" ? "Buy" : "All";
  pendingReminderTarget = { kind: kind, id: String(id) };
  markReminderOpened(kind, id);
  tryOpenPendingReminder();
}
function tryOpenPendingReminder() {
  if (!pendingReminderTarget) return;
  var ov = document.getElementById("lockOverlay");
  if ((ov && ov.classList.contains("show")) || document.documentElement.classList.contains("lock-open")) return;
  if (LOCK.busy) return;
  var t = pendingReminderTarget; pendingReminderTarget = null;
  markReminderOpened(t.kind, t.id);
  if (typeof openReminderCard === "function") setTimeout(function() { try { openReminderCard(t.kind, t.id); } catch (e) {} }, 420);
}
async function consumePushMarks() {
  try {
    if (typeof caches === "undefined") return;
    var cache = await caches.open("md-push-marks");
    var reqs = await cache.keys();
    var changed = false;
    for (var i = 0; i < reqs.length; i++) {
      try {
        var u = new URL(reqs[i].url);
        var m = decodeURIComponent(u.pathname).match(/__md_push__\/([^/]+):(.+)$/);
        if (m) {
          var kind = m[1] === "Buy" ? "Buy" : "All", id = m[2];
          var res = await cache.match(reqs[i]);
          var info = {};
          try { info = res ? await res.json() : {}; } catch (e) { info = {}; }
          var it = findReminderById(kind, id);
          if (it && it.Напоминание && !it.НапоминаниеОтправлено) {
            var due = info && info.due ? Date.parse(info.due) : NaN;
            var d = parseRuDate(it.Напоминание);
            var same = !isFinite(due) || (d && Math.abs(d.getTime() - due) < 10 * 60 * 1000);
            if (same) { it.НапоминаниеОтправлено = true; changed = true; if (typeof queueSheetUpsert === "function") { try { queueSheetUpsert(kind, it); } catch (e) {} } }
          }
        }
        await cache.delete(reqs[i]);
      } catch (e) {}
    }
    if (changed) { try { saveSt(); } catch (e) {} if (typeof updateReminderBadge === "function") { try { updateReminderBadge(); } catch (e) {} } }
  } catch (e) {}
}
function consumeReminderParam() {
  try {
    var m = String(location.search || "").match(/[?&]rem=([^&]+)/);
    if (!m) return;
    var raw = decodeURIComponent(m[1]), p = raw.split(":");
    requestOpenReminder(p[0] || "All", p.slice(1).join(":"));
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
  } catch (e) {}
}
function savePinFromSettings() {
  var el = document.getElementById("s_pin");
  var v = (el && el.value ? el.value : "").replace(/\D/g, "").slice(0, 4);
  if (v.length !== 4) { showToast("Введите код-пароль из 4 цифр"); return; }
  setPinCode(v); showToast("Код-пароль сохранён");
  if (currentTab === "Settings") renderCurrentTab();
}
async function setupFaceID() {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    showToast("Face ID доступен только по HTTPS / в Safari"); return;
  }
  try {
    var ch = new Uint8Array(32); crypto.getRandomValues(ch);
    var uid = new Uint8Array(16); crypto.getRandomValues(uid);
    var cred = await navigator.credentials.create({
      publicKey: {
        challenge: ch, rp: { name: "Мои дела" },
        user: { id: uid, name: "user@moidela", displayName: "Пользователь" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
        timeout: 60000
      }
    });
    appSettings.faceIdCredId = bufToB64(cred.rawId); appSettings.faceIdEnabled = true;
    saveCfg(); showToast(hasPin() ? "Face ID подключён" : "Face ID подключён — задайте код-пароль");
    if (currentTab === "Settings") renderCurrentTab();
  } catch (e) { showToast("Не удалось включить Face ID"); }
}
function disableFaceID() {
  appSettings.faceIdEnabled = false; appSettings.faceIdCredId = "";
  saveCfg(); showToast("Вход по Face ID отключён");
  if (currentTab === "Settings") renderCurrentTab();
}
async function verifyFaceID() {
  if (LOCK.busy || LOCK.faceInFlight) return;
  LOCK.faceAutoShown = true; LOCK.faceWaitVisible = false;
  if (LOCK.faceTimer) { clearTimeout(LOCK.faceTimer); LOCK.faceTimer = null; }
  var sub = document.getElementById("lockSubText"), btn = document.getElementById("btnFace");
  if (!window.PublicKeyCredential || !navigator.credentials || !hasFace()) {
    if (sub) sub.textContent = hasPin() ? "Face ID недоступен. Введите код-пароль" : "Face ID недоступен. Придумайте код-пароль";
    setLockMsg("Используйте код-пароль из 4 цифр", true);
    var pa = document.getElementById("pinArea"); if (pa) { pa.classList.remove("pin-attn"); void pa.offsetWidth; pa.classList.add("pin-attn"); }
    return;
  }
  LOCK.busy = true;
  LOCK.faceInFlight = true;
  LOCK.faceAttempted = true;
  LOCK.pinVisible = false;
  updateLockUI();
  if (sub) sub.textContent = "Сканирование Face ID...";
  if (btn) btn.classList.add("scanning");
  var box = document.getElementById("lockBox"); if (box) box.classList.add("scanning");
  try {
    var ch = new Uint8Array(32); crypto.getRandomValues(ch);
    await navigator.credentials.get({
      publicKey: {
        challenge: ch,
        allowCredentials: [{ id: b64ToBuf(appSettings.faceIdCredId), type: "public-key", transports: ["internal"] }],
        userVerification: "required", timeout: 60000
      }
    });
    if (btn) btn.classList.remove("scanning");
    if (box) box.classList.remove("scanning");
    LOCK.faceInFlight = false;
    LOCK.busy = false;
    unlockWithAnim("face");
  } catch (e) {
    if (btn) btn.classList.remove("scanning");
    if (box) box.classList.remove("scanning");
    LOCK.faceInFlight = false;
    LOCK.busy = false;
    if (sub) sub.textContent = hasPin() ? "Face ID не пройден. Введите код-пароль ниже" : "Face ID не пройден. Придумайте код-пароль";
    setLockMsg("Face ID не распознан — используйте код-пароль", true);
    LOCK.pinVisible = true;
    updateLockUI();
    var pa2 = document.getElementById("pinArea"); if (pa2) { pa2.classList.remove("pin-attn"); void pa2.offsetWidth; pa2.classList.add("pin-attn"); }
  }
}
document.addEventListener("click", function(e) {
  if (!e.target.closest(".csel")) document.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); if (typeof cselResetSearch === "function") cselResetSearch(el); });
  if (!e.target.closest("#pagePicker") && !e.target.closest("#dockMenuBtn")) closePageChooser();
});
function cselNorm(s) { return String(s == null ? "" : s).toLowerCase().replace(/ё/g, "е"); }
function cselHighlightHtml(label, q) {
  var s = String(label == null ? "" : label);
  if (!q) return esc(s);
  var nq = cselNorm(q); if (!nq) return esc(s);
  var ls = cselNorm(s), idx = ls.indexOf(nq);
  if (idx < 0) return esc(s);
  return esc(s.slice(0, idx)) + '<mark class="csel-hl">' + esc(s.slice(idx, idx + nq.length)) + '</mark>' + esc(s.slice(idx + nq.length));
}
function cselOptLabelEl(opt) { return opt ? (opt.querySelector(".csel-lbl") || opt.querySelector("span")) : null; }
function cselAddCheck(opt) {
  if (!opt || opt.getAttribute("data-v") === "__new__") return;
  var acts = opt.querySelector(".csel-opt-acts");
  if (acts) {
    if (acts.querySelector(".csel-chk")) return;
    var plus = acts.querySelector(".csel-plus");
    if (plus) plus.insertAdjacentHTML("beforebegin", '<span class="csel-chk">✓</span>');
    else acts.insertAdjacentHTML("afterbegin", '<span class="csel-chk">✓</span>');
  } else if (!opt.querySelector(".csel-chk")) {
    opt.insertAdjacentHTML("beforeend", '<span class="csel-chk">✓</span>');
  }
}
function cselResetSearch(box) {
  if (!box) return;
  var inp = box.querySelector(".csel-search");
  if (inp) { inp.value = ""; try { inp.blur(); } catch (e) {} }
  box.querySelectorAll(".csel-opt").forEach(function(o) {
    o.classList.remove("csel-hidden");
    o.removeAttribute("data-new-value");
    var lbl = o.getAttribute("data-label");
    var sp = cselOptLabelEl(o);
    if (sp && lbl !== null) sp.innerHTML = esc(lbl);
  });
}
function cselNewOptText(base, q) {
  q = String(q || "").trim();
  if (!q) return base || "";
  var shown = q.length > 42 ? q.slice(0, 41) + "…" : q;
  return '+ Создать «' + shown + '»';
}
function cselFilterList(box) {
  if (!box) return;
  var inp = box.querySelector(".csel-search"); if (!inp) return;
  var q = String(inp.value || "").trim(), nq = cselNorm(q);
  var exact = false;
  if (nq) {
    box.querySelectorAll(".csel-opt").forEach(function(o) {
      if (exact || o.getAttribute("data-v") === "__new__") return;
      var lbl = o.getAttribute("data-label");
      if (lbl !== null && cselNorm(lbl) === nq) exact = true;
    });
  }
  box.querySelectorAll(".csel-opt").forEach(function(o) {
    var isNew = o.getAttribute("data-v") === "__new__";
    var sp = cselOptLabelEl(o);
    var lbl = o.getAttribute("data-label");
    if (lbl === null && sp) { lbl = sp.textContent; o.setAttribute("data-label", lbl); }
    if (isNew) {
      o.classList.remove("csel-hidden");
      if (q && !exact) {
        o.setAttribute("data-new-value", q.slice(0, 200));
        if (sp) sp.innerHTML = esc(cselNewOptText(lbl, q));
      } else {
        o.removeAttribute("data-new-value");
        if (sp) sp.innerHTML = esc(lbl || "");
      }
      return;
    }
    var match = !nq || cselNorm(lbl).indexOf(nq) !== -1;
    o.classList.toggle("csel-hidden", !match);
    if (sp) sp.innerHTML = match ? cselHighlightHtml(lbl, q) : esc(lbl || "");
  });
  var list = box.querySelector(".csel-list");
  if (list) list.scrollTop = 0;
}
function cselSearchClick(ev) { if (ev) ev.stopPropagation(); }
function cselSearchKey(ev, inp) {
  var box = inp && inp.closest ? inp.closest(".csel") : null; if (!box) return;
  if (ev.key === "Escape" || ev.key === "Esc") {
    ev.preventDefault(); ev.stopPropagation();
    box.classList.remove("open", "drop-up"); cselResetSearch(box);
  } else if (ev.key === "Enter") {
    ev.preventDefault(); ev.stopPropagation();
    var nq = cselNorm(String(inp.value || "").trim());
    var exactOpt = null;
    if (nq) {
      box.querySelectorAll(".csel-opt:not(.csel-new):not(.csel-hidden)").forEach(function(o) {
        if (exactOpt) return;
        if (cselNorm(o.getAttribute("data-label") || "") === nq) exactOpt = o;
      });
    }
    var newOpt = box.querySelector('.csel-opt.csel-new:not(.csel-hidden)');
    var typedNew = newOpt && newOpt.getAttribute("data-new-value") ? newOpt : null;
    var opt = exactOpt || ((nq && typedNew) ? null : box.querySelector('.csel-opt:not(.csel-new):not(.csel-hidden)')) || typedNew;
    if (opt) {
      if (box.classList.contains("multi")) { try { opt.click(); } catch (e) {} }
      else pickCSel(opt, ev);
    }
  }
}
function cselEnsureSearch(box) {
  if (!box) return null;
  var inp = box.querySelector(".csel-search");
  if (inp) return inp;
  var btn = box.querySelector(".csel-btn"); if (!btn) return null;
  inp = document.createElement("input");
  inp.type = "text"; inp.className = "csel-search"; inp.autocomplete = "off"; inp.spellcheck = false;
  inp.setAttribute("placeholder", "Поиск..."); inp.setAttribute("aria-label", "Поиск");
  inp.addEventListener("click", cselSearchClick);
  inp.addEventListener("input", function() { cselFilterList(box); });
  inp.addEventListener("keydown", function(e) { cselSearchKey(e, inp); });
  var arr = btn.querySelector(".csel-arr");
  if (arr) btn.insertBefore(inp, arr); else btn.appendChild(inp);
  return inp;
}
function buildSelect(id, items, curVal, onChg, styleStr, dictKind) {
  var raw = (items || []).map(function(x) { return typeof x === "object" ? x : { v: String(x), l: String(x) }; });
  var newLabel = "", hasNew = false, list = [];
  raw.forEach(function(o) {
    var v = String(o.v == null ? "" : o.v);
    if (v === "__new__") { hasNew = true; if (o.l) newLabel = o.l; return; }
    if (!list.some(function(x) { return x.v === v; })) list.push({ v: v, l: String(o.l == null ? o.v : o.l) });
  });
  var curStr = String(curVal == null ? "" : curVal);
  if (curStr === "__new__") curStr = "";
  if (curStr && !list.some(function(x) { return x.v === curStr; })) list.unshift({ v: curStr, l: curStr });
  if (!list.length) list = [{ v: "", l: "— Пусто —" }];
  if (hasNew) list.push({ v: "__new__", l: newLabel || "Новая" });
  var cur = list.find(function(x) { return x.v === curStr; });
  if (!cur && curStr === "") cur = { v: "", l: "— Пусто —" };
  if (!cur) cur = list.find(function(x) { return x.v !== "__new__"; }) || list[0];
  var idAttr = id ? ' id="' + id + '"' : '';
  var chAttr = onChg ? ' data-chg="' + esc(onChg) + '"' : '';
  var stAttr = styleStr ? ' style="' + styleStr + '"' : '';
  var dictAttr = dictKind ? ' data-dict="' + esc(dictKind) + '"' : '';
  var optsHtml = list.map(function(o) {
    var isNew = o.v === "__new__";
    var isS = !isNew && o.v === cur.v;
    return '<div class="csel-opt' + (isNew ? ' csel-new' : '') + (isS ? ' sel' : '') + '" data-v="' + esc(o.v) + '" data-label="' + esc(o.l) + '" onclick="pickCSel(this,event)"><span class="csel-lbl">' + esc(o.l) + '</span><span class="csel-opt-acts">' + (isS ? '<span class="csel-chk">✓</span>' : '') + (isNew ? '<span class="csel-plus">+</span>' : '') + '</span></div>';
  }).join("");
  return '<div class="csel"' + dictAttr + stAttr + '><input type="hidden"' + idAttr + ' value="' + esc(cur.v) + '"' + chAttr + ' /><div class="csel-btn" role="button" tabindex="0" onclick="toggleCSel(this,event)"><span class="csel-val">' + esc(cur.l) + '</span><input type="text" class="csel-search" autocomplete="off" spellcheck="false" placeholder="Поиск..." aria-label="Поиск" onclick="cselSearchClick(event)" oninput="cselFilterList(this.closest(\'.csel\'))" onkeydown="cselSearchKey(event,this)" /><svg class="csel-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div><div class="csel-list">' + optsHtml + '</div></div>';
}
function toggleCSel(btn, ev) {
  if (ev) ev.stopPropagation();
  var box = btn.closest(".csel"), wasOpen = box.classList.contains("open");
  document.querySelectorAll(".csel.open").forEach(function(el) {
    if (el !== box) { el.classList.remove("open", "drop-up"); cselResetSearch(el); }
  });
  if (!wasOpen) {
    var rect = btn.getBoundingClientRect();
    var body = btn.closest(".modal-body, .exp-row-scroll, .exp-doc-scroll, .adv-body, .vac-stats-body, .stats-body");
    var host = body || btn.closest(".modal");
    var hostRect = host ? host.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    var below = Math.max(60, Math.min(window.innerHeight, hostRect.bottom) - rect.bottom - 8);
    var above = Math.max(60, rect.top - Math.max(0, hostRect.top) - 8);
    var useUp = below < 235 && above > below;
    var list = box.querySelector(".csel-list");
    if (list) list.style.maxHeight = Math.max(72, Math.min(218, useUp ? above : below)) + "px";
    if (useUp) box.classList.add("drop-up"); else box.classList.remove("drop-up");
    box.classList.add("open");
    cselEnsureSearch(box);
    cselResetSearch(box);
  } else {
    box.classList.remove("open", "drop-up");
    cselResetSearch(box);
  }
}
function cselSetNewValue(box, val) {
  var inp = box.querySelector("input[type=hidden]");
  if (inp) inp.value = val;
  box.querySelectorAll(".csel-opt").forEach(function(o) { o.classList.remove("sel"); var c = o.querySelector(".csel-chk"); if (c) c.remove(); });
  var list = box.querySelector(".csel-list"), opt = null;
  if (list) {
    list.querySelectorAll(".csel-opt").forEach(function(o) {
      if (!opt && o.getAttribute("data-v") !== "__new__" && String(o.getAttribute("data-v") || "") === val) opt = o;
    });
    if (!opt) {
      opt = document.createElement("div");
      opt.className = "csel-opt sel";
      opt.setAttribute("data-v", val); opt.setAttribute("data-label", val);
      opt.setAttribute("onclick", "pickCSel(this,event)");
      var sp = document.createElement("span"); sp.className = "csel-lbl"; sp.textContent = val; opt.appendChild(sp);
      var acts = document.createElement("span"); acts.className = "csel-opt-acts"; acts.innerHTML = '<span class="csel-chk">✓</span>'; opt.appendChild(acts);
      var newOpt = list.querySelector(".csel-opt.csel-new");
      if (newOpt) list.insertBefore(opt, newOpt); else list.appendChild(opt);
    } else {
      opt.classList.add("sel");
      cselAddCheck(opt);
    }
  }
  var lbl = box.querySelector(".csel-val");
  if (lbl) lbl.textContent = val;
}
function pickCSel(opt, ev) {
  if (ev) ev.stopPropagation();
  var box = opt.closest(".csel"), inp = box.querySelector("input[type=hidden]"), val = opt.getAttribute("data-v");
  if (inp) inp.setAttribute("data-prev", inp.value);
  var fn = inp ? inp.getAttribute("data-chg") : "";
  var typedNew = (val === "__new__") ? String(opt.getAttribute("data-new-value") || "").trim().slice(0, 200) : "";
  box.classList.remove("open", "drop-up");
  cselResetSearch(box);
  if (val === "__new__") {
    if (typedNew) {
      var dk = box.getAttribute("data-dict");
      if (dk && typeof addDictValue === "function") { var added = addDictValue(dk, typedNew); if (added) typedNew = added; }
      cselSetNewValue(box, typedNew);
      if (fn) (new Function("value", fn))(typedNew);
    } else if (fn) (new Function("value", fn))(val);
    return;
  }
  if (inp) inp.value = val;
  var lbl = cselOptLabelEl(opt);
  box.querySelector(".csel-val").textContent = lbl ? lbl.textContent : val;
  box.querySelectorAll(".csel-opt").forEach(function(o) { o.classList.remove("sel"); var c = o.querySelector(".csel-chk"); if (c) c.remove(); });
  opt.classList.add("sel");
  cselAddCheck(opt);
  if (fn) (new Function("value", fn))(val);
}
function setSelectValue(id, val) {
  var inp = document.getElementById(id); if (!inp) return;
  val = String(val == null ? "" : val);
  if (val === "__new__") val = "";
  inp.value = val;
  var box = inp.closest(".csel"); if (!box) return;
  var found = false, firstLabel = "";
  box.querySelectorAll(".csel-opt").forEach(function(o) {
    var ov = String(o.getAttribute("data-v") == null ? "" : o.getAttribute("data-v"));
    if (!firstLabel) { var fs = cselOptLabelEl(o); if (fs) firstLabel = fs.textContent; }
    var isNew = ov === "__new__";
    var isS = !isNew && ov === val;
    o.classList.toggle("sel", isS);
    var chk = o.querySelector(".csel-chk");
    if (isS) { cselAddCheck(o); found = true; }
    else if (chk) chk.remove();
  });
  if (!found && val !== "") {
    var list = box.querySelector(".csel-list");
    if (list) {
      var opt = document.createElement("div");
      opt.className = "csel-opt sel"; opt.setAttribute("data-v", val); opt.setAttribute("data-label", val); opt.setAttribute("onclick", "pickCSel(this,event)");
      var sp = document.createElement("span"); sp.className = "csel-lbl"; sp.textContent = val; opt.appendChild(sp);
      var acts = document.createElement("span"); acts.className = "csel-opt-acts"; acts.innerHTML = '<span class="csel-chk">✓</span>'; opt.appendChild(acts);
      var newOpt = list.querySelector(".csel-opt.csel-new");
      if (newOpt) list.insertBefore(opt, newOpt); else list.appendChild(opt);
      found = true;
    }
  }
  var lbl = box.querySelector(".csel-val");
  if (lbl) lbl.textContent = val !== "" ? val : (firstLabel || "");
}
function multiCselSelected(box) {
  var out = [];
  if (!box) return out;
  box.querySelectorAll(".csel-opt.sel").forEach(function(o) {
    var v = String(o.getAttribute("data-v") || "");
    if (v && v !== "__new__" && out.indexOf(v) === -1) out.push(v);
  });
  return out;
}
function updateMultiCsel(box, emptyLabel) {
  if (!box) return [];
  var labels = [];
  box.querySelectorAll(".csel-opt.sel").forEach(function(o) {
    if (String(o.getAttribute("data-v") || "") === "__new__") return;
    var lbl = String(o.getAttribute("data-label") || o.getAttribute("data-v") || "").trim();
    if (lbl) labels.push(lbl);
  });
  var val = box.querySelector(".csel-val");
  if (val) val.textContent = labels.length ? labels.join(", ") : (emptyLabel || "Не выбрано");
  var inp = box.querySelector('input[type="hidden"]');
  if (inp) inp.value = multiCselSelected(box).join(",");
  return labels;
}
function toggleMultiCSel(opt, ev, fnName) {
  if (ev) { ev.stopPropagation(); }
  var box = opt && opt.closest ? opt.closest(".csel") : null;
  if (!box) return;
  if (String(opt.getAttribute("data-v") || "") === "__new__") return;
  var sel = !opt.classList.contains("sel");
  opt.classList.toggle("sel", sel);
  var chk = opt.querySelector(".csel-chk");
  if (chk) chk.textContent = sel ? "✓" : "";
  updateMultiCsel(box, box.getAttribute("data-empty") || "Не выбрано");
  if (fnName && typeof window[fnName] === "function") window[fnName](String(opt.getAttribute("data-v") || ""), sel);
}
function multiCSelNew(opt, ev, fnName) {
  if (ev) { ev.stopPropagation(); }
  var box = opt && opt.closest ? opt.closest(".csel") : null;
  var typedNew = opt ? String(opt.getAttribute("data-new-value") || "").trim().slice(0, 200) : "";
  if (box) {
    box.classList.remove("open", "drop-up");
    cselResetSearch(box);
  }
  if (fnName && typeof window[fnName] === "function") {
    if (typedNew) window[fnName](typedNew);
    else window[fnName]();
  }
}
function buildMultiSelect(id, items, selectedVals, toggleFnName, newFnName, newLabel, emptyLabel, chipsHostId) {
  var selected = (selectedVals || []).map(function(x) { return String(x == null ? "" : x).trim(); }).filter(function(x) { return !!x; });
  var list = [], seen = {};
  (items || []).forEach(function(x) {
    var o = typeof x === "object" && x ? x : { v: String(x), l: String(x) };
    var v = String(o.v == null ? "" : o.v).trim();
    if (!v || v === "__new__" || seen[v]) return;
    seen[v] = 1;
    list.push({ v: v, l: String(o.l == null ? v : o.l) });
  });
  selected.forEach(function(v) { if (!seen[v]) { seen[v] = 1; list.push({ v: v, l: v }); } });
  var curLabels = selected.map(function(v) {
    for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i].l;
    return v;
  });
  var optsHtml = list.map(function(o) {
    var isS = selected.indexOf(o.v) >= 0;
    return '<div class="csel-opt' + (isS ? ' sel' : '') + '" data-v="' + esc(o.v) + '" data-label="' + esc(o.l) + '" onclick="toggleMultiCSel(this,event,\'' + toggleFnName + '\')"><span class="csel-lbl">' + esc(o.l) + '</span><span class="csel-opt-acts"><span class="csel-chk">' + (isS ? '✓' : '') + '</span></span></div>';
  }).join("");
  optsHtml += '<div class="csel-opt csel-new" data-v="__new__" data-label="' + esc(newLabel || "+ Добавить") + '" onclick="multiCSelNew(this,event,\'' + newFnName + '\')"><span class="csel-lbl">' + esc(newLabel || "+ Добавить") + '</span><span class="csel-opt-acts"><span class="csel-plus">+</span></span></div>';
  var idAttr = id ? ' id="' + esc(id) + '"' : '';
  var chipsAttr = chipsHostId ? ' data-chips="' + esc(chipsHostId) + '"' : '';
  return '<div class="csel multi"' + idAttr + chipsAttr + ' data-empty="' + esc(emptyLabel || "Не выбрано") + '">' +
    '<input type="hidden" value="' + esc(selected.join(",")) + '" />' +
    '<div class="csel-btn" role="button" tabindex="0" onclick="toggleCSel(this,event)"><span class="csel-val">' + esc(curLabels.length ? curLabels.join(", ") : (emptyLabel || "Не выбрано")) + '</span>' +
    '<input type="text" class="csel-search" autocomplete="off" spellcheck="false" placeholder="Поиск..." aria-label="Поиск" onclick="cselSearchClick(event)" oninput="cselFilterList(this.closest(\'.csel\'))" onkeydown="cselSearchKey(event,this)" />' +
    '<svg class="csel-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>' +
    '<div class="csel-list">' + optsHtml + '</div></div>';
}
function addDictValue(kind, value) {
  value = String(value || "").trim();
  if (!kind || !value || value === "__new__") return "";
  if (!appSettings.dicts || typeof appSettings.dicts !== "object") appSettings.dicts = {};
  if (!Array.isArray(appSettings.dicts[kind])) appSettings.dicts[kind] = [];
  appSettings.dicts[kind] = appSettings.dicts[kind].filter(function(x) { return String(x || "").trim() && String(x).trim() !== "__new__"; });
  var key = value.toLowerCase().replace(/ё/g, "е");
  var exists = appSettings.dicts[kind].some(function(x) { return String(x || "").trim().toLowerCase().replace(/ё/g, "е") === key; });
  if (!exists) appSettings.dicts[kind].push(value);
  if (typeof saveCfg === "function") saveCfg();
  try { localStorage.setItem("md_dicts_dirty", "1"); } catch (e) {}
  if (navigator.onLine && typeof pushDictsSnapshot === "function") { try { pushDictsSnapshot(); } catch (e) {} }
  return value;
}
function getDicts() {
  var cats = new Set(["Общее"]), emps = new Set();
  function clean(v) { v = String(v || "").trim(); return v === "__new__" ? "" : v; }
  if (appSettings.defEmp) emps.add(appSettings.defEmp);
  ((appSettings.dicts && appSettings.dicts.categories) || []).forEach(function(v) { v = clean(v); if (v) cats.add(v); });
  ((appSettings.dicts && appSettings.dicts.employees) || []).forEach(function(v) { v = clean(v); if (v) emps.add(v); });
  (appData.All || []).forEach(function(r) { var c = clean(r.Категория), e = clean(r.Исполнитель); if (c) cats.add(c); if (e) emps.add(e); });
  (appData.Vacations || []).forEach(function(r) { var e = clean(r.Сотрудник); if (e) emps.add(e); });
  function sortRu(a, b) { return String(a).localeCompare(String(b), "ru"); }
  return { categories: Array.from(cats).sort(sortRu), employees: Array.from(emps).sort(sortRu) };
}
function isFileMode() { return false; }
var CONN_ICO_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H8a6 6 0 0 1-1.4-11.84"/><path d="M9.5 5.5A6 6 0 0 1 18 10h-.5a4.5 4.5 0 0 1 3.1 7.77"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
var CONN_ICO_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><polyline points="4 3 4 8 9 8"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><polyline points="20 21 20 16 15 16"/></svg>';
var CONN_ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H8a6 6 0 0 1-1.4-11.84"/><path d="M9.5 5.5A6 6 0 0 1 18 10h-.5a4.5 4.5 0 0 1 3.1 7.77"/><polyline points="8.5 13.5 10.8 15.8 15.2 11.4" stroke-width="2.6"/></svg>';
var CONN_ICO_ERR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H8a6 6 0 0 1-1.4-11.84"/><path d="M9.5 5.5A6 6 0 0 1 18 10h-.5a4.5 4.5 0 0 1 3.1 7.77"/><line x1="9" y1="11" x2="15" y2="17" stroke-width="2.6"/><line x1="15" y1="11" x2="9" y2="17" stroke-width="2.6"/></svg>';
var connState = { hold: false, holdTimer: null, mode: "" };
var syncProgress = { active: false, kind: "", pct: 0, label: "", phase: null, startedAt: 0 };
var CONN_RING_SVG = '<svg class="conn-ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="conn-ring-track" cx="22" cy="22" r="19.4" pathLength="100"></circle><circle class="conn-ring-fill" cx="22" cy="22" r="19.4" pathLength="100" transform="rotate(-90 22 22)"></circle><circle class="conn-ring-dot" cx="22" cy="2.6" r="2.2"></circle></svg>';
function connRingSet(b, pct) {
  if (!b) return;
  pct = Math.max(0, Math.min(100, Number(pct) || 0));
  var fill = b.querySelector(".conn-ring-fill");
  if (fill) fill.style.strokeDashoffset = String(100 - pct);
  var dot = b.querySelector(".conn-ring-dot");
  if (dot) {
    var ang = pct / 100 * Math.PI * 2 - Math.PI / 2;
    dot.setAttribute("cx", (22 + 19.4 * Math.cos(ang)).toFixed(2));
    dot.setAttribute("cy", (22 + 19.4 * Math.sin(ang)).toFixed(2));
    dot.style.opacity = pct > 0 ? "1" : "0";
  }
  b.setAttribute("data-progress", String(Math.round(pct)));
}
function syncProgressHaptic(fromPct, toPct) {
  try {
    if (typeof navigator === "undefined" || !navigator.vibrate) return;
    var a = Math.floor((Number(fromPct) || 0) / 25), b = Math.floor(Math.min(100, Number(toPct) || 0) / 25);
    for (var i = a + 1; i <= b && i <= 4; i++) navigator.vibrate(i === 4 ? [14, 26, 18] : 10);
  } catch (e) {}
}
function connRingJump(pct) {
  var b = document.getElementById("connBadge"); if (!b) return;
  b.classList.add("ring-no-anim");
  connRingSet(b, pct);
  try { void b.offsetWidth; } catch (e) {}
  b.classList.remove("ring-no-anim");
}
function connSetIcon(b, ico) {
  var host = b.querySelector(".conn-ico");
  if (!host) {
    b.innerHTML = CONN_RING_SVG + '<span class="conn-ico"></span><span class="q-cnt-badge" id="connQueueCnt"></span>';
    host = b.querySelector(".conn-ico");
  }
  if (!host) { b.innerHTML = ico; return; }
  if (host.getAttribute("data-ico") === ico) return;
  host.setAttribute("data-ico", ico);
  host.innerHTML = ico;
}
function syncProgressLabelFor(kind) { return kind === "upload" ? "Выгрузка изменений" : "Загрузка из Google Таблицы"; }
function syncProgressRender() {
  var b = document.getElementById("connBadge"); if (!b) return;
  if (b.classList.contains("state-loading") || b.classList.contains("state-pull")) connRingSet(b, syncProgress.pct);
  if (syncProgress.active && b.classList.contains("state-loading")) {
    var pct = Math.round(syncProgress.pct);
    var txt = (syncProgress.label || syncProgressLabelFor(syncProgress.kind)) + " — " + pct + "%";
    b.title = txt; b.setAttribute("aria-label", txt);
  }
}
function syncProgressStart(kind, label) {
  syncProgress.active = true;
  syncProgress.kind = kind || "download";
  syncProgress.pct = 0;
  syncProgress.label = label || syncProgressLabelFor(syncProgress.kind);
  syncProgress.phase = null;
  syncProgress.startedAt = Date.now();
  connRingJump(0);
  if (typeof refreshConnBadge === "function") refreshConnBadge(true);
  syncProgressRender();
}
function syncProgressSet(pct, label) {
  if (!syncProgress.active) return;
  pct = Math.max(0, Math.min(100, Number(pct) || 0));
  var prev = syncProgress.pct;
  syncProgress.pct = pct;
  if (pct > prev) syncProgressHaptic(prev, pct);
  if (label) syncProgress.label = label;
  syncProgressRender();
}
function syncProgressAdvance(pct, label) {
  if (!syncProgress.active) return;
  pct = Math.max(0, Math.min(100, Number(pct) || 0));
  if (pct > syncProgress.pct) { syncProgressSet(pct, label); return; }
  if (label) syncProgress.label = label;
  syncProgressRender();
}
function syncProgressPhase(from, to, label) {
  if (!syncProgress.active) return;
  from = Math.max(0, Math.min(100, Number(from) || 0));
  to = Math.max(from, Math.min(100, Number(to) || 0));
  syncProgress.phase = { from: from, to: to };
  syncProgressSet(from, label);
}
function syncProgressPhaseAt(f, label) {
  if (!syncProgress.active || !syncProgress.phase) return;
  f = Math.max(0, Math.min(1, Number(f) || 0));
  var ph = syncProgress.phase;
  syncProgressSet(ph.from + (ph.to - ph.from) * f, label);
}
function syncProgressFinish(ok) {
  if (!syncProgress.active) return;
  syncProgress.active = false;
  syncProgress.phase = null;
  if (ok) { if (syncProgress.pct < 100) syncProgressHaptic(syncProgress.pct, 100); syncProgress.pct = 100; }
  var b = document.getElementById("connBadge");
  if (b && (b.classList.contains("state-loading") || b.classList.contains("state-ok") || b.classList.contains("state-err"))) connRingSet(b, ok ? 100 : syncProgress.pct);
}
function connProgressTitle(label, pct) {
  pct = Math.round(Math.max(0, Math.min(100, Number(pct) || 0)));
  return (label || "Обновление…") + (pct > 0 ? " — " + pct + "%" : "…");
}
function connBadgeSet(mode, p) {
  connState.mode = mode;
  var b = document.getElementById("connBadge"); if (!b) return;
  var keepMap = { pull: ["state-pull"], loading: ["state-loading"], ok: ["state-ok"], err: ["state-err"], paused: ["state-paused", "offline"], offline: ["state-offline", "offline"] };
  var keep = keepMap[mode] || [];
  var allCls = ["state-pull", "state-loading", "state-ok", "state-err", "state-offline", "state-paused", "ready", "syncing", "offline"];
  for (var ci = 0; ci < allCls.length; ci++) {
    if (keep.indexOf(allCls[ci]) === -1) b.classList.remove(allCls[ci]);
  }
  if (mode !== "pull" || !(p && p.ready)) b.classList.remove("ready");
  b.style.removeProperty("--conn-deg");
  if (mode === "hidden") {
    b.style.display = "none"; connSetIcon(b, CONN_ICO_OFF);
    connRingSet(b, syncProgress.active ? syncProgress.pct : 0);
    b.title = "Синхронизация"; b.setAttribute("aria-label", "Синхронизация");
    return;
  }
  b.style.display = "inline-flex";
  if (mode === "paused") {
    b.classList.add("state-paused", "offline"); connSetIcon(b, CONN_ICO_OFF);
    connRingSet(b, 0);
    var ptxt = "Синхронизация приостановлена — нажмите на облачко, чтобы включить";
    b.title = ptxt; b.setAttribute("aria-label", ptxt);
    return;
  }
  if (mode === "pull") {
    var ready = !!(p && p.ready);
    b.classList.add("state-pull"); if (ready) b.classList.add("ready");
    connSetIcon(b, CONN_ICO_REFRESH);
    b.style.setProperty("--conn-deg", Math.round((p && p.deg) || 0) + "deg");
    connRingSet(b, p && typeof p.pct === "number" ? p.pct : 0);
    b.title = ready ? "Отпустите для обновления" : "Потяните для обновления";
    b.setAttribute("aria-label", b.title);
  } else if (mode === "loading") {
    b.classList.add("state-loading"); connSetIcon(b, CONN_ICO_REFRESH);
    var pct = (p && typeof p.pct === "number") ? p.pct : (syncProgress.active ? syncProgress.pct : 0);
    var lbl = (p && p.label) || (syncProgress.active ? syncProgress.label : "Обновление");
    connRingSet(b, pct);
    b.title = connProgressTitle(lbl, pct); b.setAttribute("aria-label", b.title);
  } else if (mode === "ok") {
    b.classList.add("state-ok"); connSetIcon(b, CONN_ICO_OK);
    connRingSet(b, 100);
    b.title = "Обновлено — 100%"; b.setAttribute("aria-label", b.title);
  } else if (mode === "err") {
    b.classList.add("state-err"); connSetIcon(b, CONN_ICO_ERR);
    connRingSet(b, 100);
    b.title = "Не удалось обновить"; b.setAttribute("aria-label", "Не удалось обновить");
  } else {
    b.classList.add("state-offline", "offline"); connSetIcon(b, CONN_ICO_OFF);
    connRingSet(b, 0);
    var tt = (typeof navigator !== "undefined" && !navigator.onLine) ? "Нет сети" : (netWeak ? "Медленный интернет — офлайн-режим" : (typeof readGsQueue === "function" && readGsQueue().some(function(x) { return typeof syncKindEnabled !== "function" || syncKindEnabled(x.kind || "All"); }) ? "Есть неотправленные изменения" : "Нет связи с Google Таблицей"));
    b.title = tt; b.setAttribute("aria-label", tt);
  }
}
function mdConnInfoWeak() {
  try {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return false;
    if (c.saveData) return true;
    var t = String(c.effectiveType || "");
    if (t === "slow-2g" || t === "2g") return true;
    if (typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 0.35) return true;
    if (typeof c.rtt === "number" && c.rtt > 1500) return true;
  } catch (e) {}
  return false;
}
function probeNetwork(ms) {
  ms = ms || 2200;
  if (typeof navigator !== "undefined" && navigator.onLine === false) { netWeak = false; return Promise.resolve(false); }
  if (mdConnInfoWeak()) { netWeak = true; onlineMode = false; return Promise.resolve(false); }
  if (netProbePromise) return netProbePromise;
  var ctrl = new AbortController();
  var id = setTimeout(function() { try { ctrl.abort(); } catch (e) {} }, ms);
  lastNetProbeAt = Date.now();
  var p = fetch("https://www.google.com/generate_204", { method: "GET", mode: "no-cors", cache: "no-store", signal: ctrl.signal })
    .then(function() { clearTimeout(id); netWeak = false; return true; }, function() { clearTimeout(id); netWeak = true; onlineMode = false; return false; })
    .then(function(ok) { netProbePromise = null; if (!ok) refreshConnBadge(true); return ok; });
  netProbePromise = p;
  return p;
}
function isSyncPaused() {
  try { return localStorage.getItem("md_sync_paused") === "1"; } catch (e) { return false; }
}
function setSyncPaused(v) {
  try { if (v) localStorage.setItem("md_sync_paused", "1"); else localStorage.removeItem("md_sync_paused"); } catch (e) {}
}
function syncPauseToggle() {
  if (isSyncPaused()) {
    if (!navigator.onLine) {
      if (typeof showToast === "function") showToast("Нет сети — синхронизация остаётся приостановленной");
      refreshConnBadge(true);
      return false;
    }
    setSyncPaused(false);
    try { localStorage.removeItem("md_inc_fail_ts"); } catch (e) {}
    if (typeof showToast === "function") showToast("Синхронизация включена");
    if (typeof doPullRefresh === "function") { try { doPullRefresh(); } catch (e2) {} }
    else if (typeof syncSheetData === "function") { try { syncSheetData(true); } catch (e3) {} }
    else refreshConnBadge(true);
    return true;
  }
  setSyncPaused(true);
  if (gsFlushSchedule) { clearTimeout(gsFlushSchedule); gsFlushSchedule = null; }
  if (typeof pushSyncTimer !== "undefined" && pushSyncTimer) { clearTimeout(pushSyncTimer); pushSyncTimer = null; }
  if (typeof showToast === "function") showToast("Синхронизация приостановлена — нажмите на облачко, чтобы включить");
  refreshConnBadge(true);
  if (typeof updateTaskStatusNote === "function") { try { updateTaskStatusNote(); } catch (e4) {} }
  return false;
}
function refreshConnBadge(force) {
  if (connState.hold && !force) return;
  var qall = (typeof readGsQueue === "function") ? readGsQueue() : [];
  var qn = qall.filter(function(x) { return typeof syncKindEnabled !== "function" || syncKindEnabled(x.kind || "All"); }).length;
  var syncOff = (typeof anySyncEnabled === "function") && !anySyncEnabled();
  var paused = isSyncPaused();
  var flushing = (typeof gsFlushPromise !== "undefined" && gsFlushPromise) || (typeof gsFlushBusy !== "undefined" && gsFlushBusy);
  if (currentTab === "Settings" || syncOff) connBadgeSet("hidden");
  else if (paused) connBadgeSet("paused");
  else if (syncBusy || flushing) connBadgeSet("loading");
  else if (navigator.onLine && !netWeak && qn > 0) {
    connBadgeSet("offline");
    if (typeof gsFlushSchedule === "undefined" || !gsFlushSchedule) {
      if (typeof scheduleBackgroundFlush === "function") { try { scheduleBackgroundFlush(1200); } catch (eSf) {} }
    }
  }
  else if (onlineMode && !qn) connBadgeSet("hidden");
  else connBadgeSet("offline");
  var qbadge = document.getElementById("connQueueCnt");
  if (qbadge) { qbadge.textContent = (!syncOff && qn > 0) ? String(qn) : ""; }
}
function expNum(v) { if (typeof v === "number") return isFinite(v) ? v : 0; var s = String(v == null ? "" : v).replace(/[\s\u00a0]/g, "").replace(",", "."); var n = parseFloat(s); return isFinite(n) ? n : 0; }
function round2(n) { n = Number(n) || 0; return Math.round((n + Number.EPSILON) * 100) / 100; }
function parseMoney(v) { return expNum(v); }
function sumExpenseRows(rows) { var s = 0; (rows || []).forEach(function(r) { s += round2(expNum(r.СуммаРасхода)); }); return round2(s); }

var GSHEET_STALE_MS = 5 * 60 * 1000;
function sheetLastTs() {
  var n = Number(localStorage.getItem("md_sheet_ts") || 0);
  return isFinite(n) ? n : 0;
}
function parseGSheetId(v) {
  var s = String(v || "").trim();
  var m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return "";
}
function parseGSheetGid(v) {
  var s = String(v || "");
  var m = s.match(/[?#&]gid=(\d+)/i) || s.match(/\/gid\/(\d+)/i);
  return m ? m[1] : "";
}
function gsheetCellText(c) {
  if (!c) return "";
  var v = c.v;
  if (typeof v === "number" && isFinite(v)) return String(v);
  if (typeof v === "string") {
    var dm = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)/.exec(v);
    if (dm) {
      if (c.f !== undefined && c.f !== null && String(c.f).trim() !== "") return String(c.f).trim();
      return pad2(+dm[3]) + "." + pad2(+dm[2] + 1) + "." + dm[1] + " " + pad2(+(dm[4] || 0)) + ":" + pad2(+(dm[5] || 0)) + ":" + pad2(+(dm[6] || 0));
    }
  }
  if (c.f !== undefined && c.f !== null && String(c.f) !== "") return String(c.f);
  if (v === undefined || v === null) return "";
  return String(v);
}
function gsheetErrText(e) {
  var m = String((e && e.message) || e || "");
  if (/таймаут/i.test(m)) return "таймаут загрузки Google Таблицы";
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return "нет связи с Google Таблицей";
  return m || "ошибка сети";
}
function fetchSimple(url, opts, ms) {
  ms = ms || 20000;
  var ctrl = new AbortController();
  var id = setTimeout(function() { ctrl.abort(); }, ms);
  var o = Object.assign({}, opts || {}, { signal: ctrl.signal, cache: "no-store" });
  return fetch(url, o).then(function(r) { clearTimeout(id); return r; }, function(e) {
    clearTimeout(id);
    if (e && (e.name === "AbortError" || /aborted/i.test(String(e.message || "")))) throw new Error("таймаут " + Math.round(ms / 1000) + " с");
    throw e;
  });
}
function readGsQueue() { try { return JSON.parse(localStorage.getItem("md_gs_queue") || "[]") || []; } catch (e) { return []; } }
function writeGsQueue(q) { localStorage.setItem("md_gs_queue", JSON.stringify(q || [])); }
var GS_PATCH_FIELDS = {
  All: ["ДатаВыполнения", "ДатаОкончания", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Напоминание", "НапоминаниеОтправлено", "Повтор", "Дата"],
  Notes: ["Период", "ТекстЗаписи"],
  Vacations: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий"]
};
function gsShadowKey(kind, id) { return "md_gs_shadow:" + kind + ":" + id; }
function gsReadShadow(kind, id) {
  try { return JSON.parse(localStorage.getItem(gsShadowKey(kind, id)) || "null"); } catch (e) { return null; }
}
function gsWriteShadow(kind, id, item) {
  try { localStorage.setItem(gsShadowKey(kind, id), JSON.stringify(item || {})); } catch (e) {}
}
function gsDeleteShadow(kind, id) { try { localStorage.removeItem(gsShadowKey(kind, id)); } catch (e) {} }
function gsSeedShadows(kind, items) {
  if (!GS_PATCH_FIELDS[kind]) return;
  (items || []).forEach(function(item) {
    if (item && item.Идентификатор) gsWriteShadow(kind, String(item.Идентификатор), sheetItemFor(kind, item));
  });
}
function gsPatchForOps(kind, ops) {
  if (!GS_PATCH_FIELDS[kind]) return null;
  var patches = [], shadows = [];
  (ops || []).forEach(function(op) {
    var item = op && op.item;
    var id = String(item && item.Идентификатор || "");
    if (!id) return;
    var prev = gsReadShadow(kind, id), fields = {};
    if (!prev) {
      GS_PATCH_FIELDS[kind].forEach(function(f) { if (item[f] !== undefined) fields[f] = item[f]; });
      fields.__create = true;
    } else {
      GS_PATCH_FIELDS[kind].forEach(function(f) {
        var a = JSON.stringify(prev[f] == null ? "" : prev[f]);
        var b = JSON.stringify(item[f] == null ? "" : item[f]);
        if (a !== b) fields[f] = item[f];
      });
    }
    if (Object.keys(fields).some(function(f) { return f !== "__create"; })) patches.push({ id: id, fields: fields });
    shadows.push({ id: id, item: item });
  });
  return { payload: { action: "patch", sheet: kind, patches: patches }, shadows: shadows };
}
function sheetItemFor(kind, it) {
  it = it || {};
  if (kind === "Expenses") {
    return {
      Идентификатор: it.Идентификатор || genUUID(),
      Дата: it.Дата || fmtRuDT(getTZNow()),
      Номер: it.Номер || "",
      Сумма: round2(expNum(it.Сумма)),
      Содержание: it.Содержание || "",
      Расходы: (it.Расходы || []).map(function(r) {
        r = r || {};
        return {
          Идентификатор: r.Идентификатор || (it.Идентификатор ? (it.Идентификатор + "-r" + (it.Расходы || []).indexOf(r)) : genUUID()),
          ВидРасхода: r.ВидРасхода || "",
          ВидРасходаНаименование: r.ВидРасходаНаименование || "",
          СуммаРасхода: round2(expNum(r.СуммаРасхода)),
          ДатаПлановаяОплаты: r.ДатаПлановаяОплаты || it.Дата || "",
          ДатаФактическаяОплаты: r.ДатаФактическаяОплаты || it.Дата || "",
          Описание: r.Описание || ""
        };
      })
    };
  }
  if (kind === "Buy") {
    return {
      Идентификатор: it.Идентификатор || genUUID(),
      Название: it.Название || "Новый список",
      Дата: it.Дата || "",
      Статус: it.Статус && it.Статус !== "Черновик" ? it.Статус : "В работе",
      Напоминание: it.Напоминание || "",
      НапоминаниеОтправлено: it.НапоминаниеОтправлено ? "1" : "0",
      Дела: parseBuyLinks(it.Дела).join(","),
      Товары: (it.Товары || []).map(function(x) {
        x = x || {};
        return {
          Идентификатор: x.Идентификатор || genUUID(),
          Товар: x.Товар || "",
          Количество: Number(x.Количество) || 0,
          Единица: x.Единица || "",
          Место: x.Место || "",
          Куплено: !!x.Куплено,
          Отменено: !!x.Отменено
        };
      })
    };
  }
  if (kind === "Notes") {
    return {
      Идентификатор: it.Идентификатор || genUUID(),
      Период: it.Период || fmtRuDT(getTZNow()),
      ТекстЗаписи: String(it.ТекстЗаписи || "").slice(0, 1000)
    };
  }
  if (kind === "Vacations") {
    return {
      Идентификатор: it.Идентификатор || genUUID(),
      ДатаНачала: it.ДатаНачала || "",
      ДатаОкончания: it.ДатаОкончания || "",
      Сотрудник: it.Сотрудник || "",
      КоличествоДней: Number(it.КоличествоДней) || 0,
      Статус: it.Статус || "Черновик",
      Комментарий: String(it.Комментарий || "").slice(0, 1000)
    };
  }
  return {
    Идентификатор: it.Идентификатор || genUUID(),
    ДатаВыполнения: it.ДатаВыполнения || fmtRuDT(getTZNow()),
    ДатаОкончания: it.ДатаОкончания || "",
    Категория: it.Категория || "Общее",
    Исполнитель: it.Исполнитель || "",
    ТекстДела: String(it.ТекстДела || "").slice(0, 1000),
    Приоритет: it.Приоритет || "Средний",
    СтатусДела: it.СтатусДела || "Не начато",
    Напоминание: it.Напоминание || "",
    НапоминаниеОтправлено: it.НапоминаниеОтправлено ? "1" : "0",
    Повтор: it.Повтор || "",
    Дата: it.Дата || fmtRuDT(getTZNow())
  };
}
function syncKindEnabled(kind) {
  kind = kind || "All";
  if (kind === "Buy") return appSettings.syncBuy !== false;
  if (kind === "Expenses") return appSettings.syncExpenses !== false;
  return appSettings.syncAll !== false;
}
function anySyncEnabled() {
  return appSettings.syncAll !== false || appSettings.syncExpenses !== false || appSettings.syncBuy !== false;
}
function queueSheetChange(kind, action, data) {
  kind = kind || "All";
  if (!syncKindEnabled(kind)) return;
  var id = action === "delete" ? data : (data && data.Идентификатор);
  if (!id) return;
  var q = readGsQueue();
  q = q.filter(function(x) {
    if ((x.kind || "All") !== kind) return true;
    if (x.action === "delete") return x.id !== id;
    return !(x.item && x.item.Идентификатор === id);
  });
  var op = { opId: String(Date.now()) + "_" + Math.random().toString(36).slice(2), action: action, kind: kind, t: Date.now() };
  if (action === "delete") op.id = id; else op.item = data;
  q.push(op);
  writeGsQueue(q);
  scheduleQueueUiRefresh();
  scheduleBackgroundFlush();
}
function queueSheetUpsert(kind, item) { if (item && item.Идентификатор) queueSheetChange(kind, "upsert", sheetItemFor(kind, item)); }
function queueSheetDelete(kind, itemOrId) {
  var item = itemOrId && typeof itemOrId === "object" ? itemOrId : null;
  var id = item ? String(item.Идентификатор || "") : String(itemOrId || "");
  if (!id) return;
  kind = kind || "All";
  if (!syncKindEnabled(kind)) return;
  var q = readGsQueue();
  q = q.filter(function(x) {
    if ((x.kind || "All") !== kind) return true;
    if (x.action === "delete") return x.id !== id;
    return !(x.item && x.item.Идентификатор === id);
  });
  var op = { opId: String(Date.now()) + "_" + Math.random().toString(36).slice(2), action: "delete", kind: kind, t: Date.now(), id: id };
  if (item) op.item = sheetItemFor(kind, item);
  q.push(op);
  writeGsQueue(q);
  scheduleQueueUiRefresh();
  scheduleBackgroundFlush();
}
function queueTaskPush(item) { queueSheetUpsert("All", item); }
async function sendGsPayload(url, payload) {
  var body = JSON.stringify(payload), j = null, lastErr = null;
  try {
    var resp = await fetchSimple(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body }, 25000);
    var txt = await resp.text();
    if (resp.ok) { try { j = JSON.parse(txt); } catch (e) {} }
    else lastErr = new Error("HTTP " + resp.status);
  } catch (e) { lastErr = e; }
  if (!j) {
    try {
      var u2 = url + (url.indexOf("?") >= 0 ? "&" : "?") + "payload=" + encodeURIComponent(body) + "&_=" + Date.now();
      var r2 = await fetchSimple(u2, { method: "GET" }, 25000);
      var t2 = await r2.text();
      if (!r2.ok) throw new Error("HTTP " + r2.status);
      try { j = JSON.parse(t2); } catch (e2) { throw new Error("неверный ответ сервера записи (проверьте URL Apps Script)"); }
    } catch (e3) { throw lastErr || e3; }
  }
  if (!j) throw new Error("неверный ответ сервера записи (проверьте URL Apps Script)");
  if (!j.ok) throw new Error(j.error || "ошибка записи в таблицу");
  return j;
}
var GS_FLUSH_DELAY_MS = 6000;
var gsFlushPromise = null, gsFlushSchedule = null, gsFlushBlockedUntil = 0, queueUiRefreshTimer = null, gsFlushBusy = false;
function isUiBusyForBackground() {
  try {
    if (document.body.classList.contains("form-open") || document.body.classList.contains("modal-open")) return true;
  } catch (e) {}
  return false;
}
function scheduleQueueUiRefresh() {
  if (queueUiRefreshTimer) return;
  queueUiRefreshTimer = setTimeout(function() {
    queueUiRefreshTimer = null;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (typeof refreshConnBadge === "function") refreshConnBadge(true);
  }, 120);
}
function scheduleBackgroundFlush(delayMs) {
  if (isSyncPaused()) return;
  if (!navigator.onLine || !String(appSettings.gsheetWriteUrl || "").trim()) return;
  if (!anySyncEnabled()) return;
  if (gsFlushSchedule) clearTimeout(gsFlushSchedule);
  var delay = Number(delayMs) > 0 ? Number(delayMs) : GS_FLUSH_DELAY_MS;
  delay = Math.max(delay, gsFlushBlockedUntil - Date.now());
  gsFlushSchedule = setTimeout(function() {
    gsFlushSchedule = null;
    if (!navigator.onLine || !String(appSettings.gsheetWriteUrl || "").trim()) return;
    if (isUiBusyForBackground() || (typeof mdIsLocked === "function" && mdIsLocked())) {
      scheduleBackgroundFlush(3000);
      return;
    }
    var run = function() {
      if (!navigator.onLine || isUiBusyForBackground()) { scheduleBackgroundFlush(3000); return; }
      flushGsQueue(true).then(function() {
        if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
        if (typeof refreshConnBadge === "function") refreshConnBadge(true);
      }, function() {
        if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
        if (typeof refreshConnBadge === "function") refreshConnBadge(true);
      });
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 0);
  }, delay);
}
function flushGsQueue(silent) {
  if (gsFlushPromise) return gsFlushPromise;
  gsFlushBusy = true;
  var p = (async function() {
    var initialQ = readGsQueue().filter(function(x) { return syncKindEnabled(x.kind || "All"); });
    if (!initialQ.length) return true;
    if (isSyncPaused()) return false;
    if (!navigator.onLine) throw new Error("нет сети");
    if (silent && isUiBusyForBackground()) return false;
    var url = String(appSettings.gsheetWriteUrl || "").trim();
    if (!url) throw new Error("укажите URL для записи (Apps Script) в настройках");
    var trackProgress = !silent && (!syncProgress.active || syncProgress.kind === "upload");
    var ownProgress = trackProgress && !syncProgress.active;
  if (ownProgress) syncProgressStart("upload", "Выгрузка изменений");
  var totalOps = initialQ.length, doneOps = 0, guard = 0, skippedOps = {};
  var pendingBlocked = false;
    try {
      while (guard++ < 300) {
        var q = readGsQueue().filter(function(x) { return syncKindEnabled(x.kind || "All"); });
        if (!q.length) break;
        var first = q[0], kind = first.kind || "All", action = first.action;
        var selected = [], items = [], ids = [];
        for (var i = 0; i < q.length && selected.length < 40; i++) {
          var op = q[i];
          if ((op.kind || "All") !== kind || op.action !== action) continue;
          selected.push(op);
          if (action === "delete") {
            if (op.id) ids.push(op.id);
            if (op.item) items.push(op.item);
          } else if (op.item) {
            items.push(op.item);
          }
        }
        if (!selected.length) break;
        var patchable = action === "upsert" && GS_PATCH_FIELDS[kind];
        var patchCandidates = patchable ? selected.filter(function(op) { return !skippedOps[op.opId]; }) : selected;
        var patchPack = patchable ? gsPatchForOps(kind, patchCandidates) : null;
        var fallbackUpsert = !!(patchable && !patchCandidates.length && selected.length);
        var payload = action === "delete" ? { action: "delete", sheet: kind, ids: ids, items: items } :
          (fallbackUpsert ? { action: "upsert", sheet: kind, items: items } : (patchPack ? patchPack.payload : { action: "upsert", sheet: kind, items: items }));
        if (patchPack && !patchCandidates.length && !fallbackUpsert) {
          // Defensive: no eligible update in this batch.
        } else if (patchPack && !patchPack.payload.patches.length && !fallbackUpsert) {
          patchPack.shadows.forEach(function(s) { gsWriteShadow(kind, s.id, s.item); });
        } else {
          var response = null;
          try {
            response = await sendGsPayload(url, payload);
          } catch (patchErr) {
            if (/pending changes must be acknowledged|ack blocked:/i.test(String((patchErr && patchErr.message) || patchErr))) {
              pendingBlocked = true;
              break;
            }
            if (!patchPack || !/unknown action|unsupported action/i.test(String((patchErr && patchErr.message) || patchErr))) throw patchErr;
            if (!skippedOps[first.opId]) {
              selected.forEach(function(op) { skippedOps[op.opId] = true; });
              continue;
            }
            response = await sendGsPayload(url, { action: "upsert", sheet: kind, items: items });
          }
          if (patchPack) patchPack.shadows.forEach(function(s) { gsWriteShadow(kind, s.id, s.item); });
        }
        if (pendingBlocked) break;
        var done = {};
        selected.forEach(function(x) { done[x.opId] = 1; });
        writeGsQueue(readGsQueue().filter(function(x) { return !done[x.opId]; }));
        doneOps += selected.length;
        var rem = readGsQueue().length;
        if (rem) totalOps = doneOps + rem;
        if (trackProgress) {
          var pct = totalOps > 0 ? Math.round(doneOps / totalOps * 100) : 100;
          syncProgressSet(rem ? Math.min(99, pct) : 100, rem ? "Выгрузка изменений" : "Изменения отправлены");
        }
      }
      if (pendingBlocked) {
        gsFlushBlockedUntil = Date.now() + 10000;
        pushSyncHistory("upload", false, "Ожидает принятия другой стороной");
        if (ownProgress) syncProgressFinish(false);
        return false;
      }
      if (trackProgress) {
        syncProgressSet(100, "Выгрузка завершена");
        if (ownProgress) syncProgressFinish(true);
      }
      pushSyncHistory("upload", true, "Выгружено операций: " + doneOps);
      return true;
    } catch (e) {
      if (ownProgress) syncProgressFinish(false);
      pushSyncHistory("upload", false, "Ошибка выгрузки: " + ((e && e.message) || e));
      throw e;
    }
  })();
  gsFlushPromise = p;
  p.then(function() {
    if (gsFlushPromise === p) { gsFlushPromise = null; gsFlushBusy = false; }
    if (readGsQueue().length && Date.now() >= gsFlushBlockedUntil) scheduleBackgroundFlush();
  }, function() {
    if (gsFlushPromise === p) { gsFlushPromise = null; gsFlushBusy = false; }
    if (readGsQueue().length && Date.now() >= gsFlushBlockedUntil) scheduleBackgroundFlush();
  });
  return p;
}
async function pushPendingToSheetManual() {
  if (!readGsQueue().length) {
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    return true;
  }
  if (!navigator.onLine) return false;
  try {
    await flushGsQueue();
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (typeof refreshConnBadge === "function") refreshConnBadge(true);
    showToast("Отправлено");
    return true;
  } catch (e) {
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (typeof refreshConnBadge === "function") refreshConnBadge(true);
    showToast("Не удалось записать: " + gsheetErrText(e));
    return false;
  }
}
async function testSheetWriteUrl() {
  var url = String(appSettings.gsheetWriteUrl || "").trim();
  if (!url) { showToast("URL записи не указан"); return; }
  try {
    var r = await fetchSimple(url + (url.indexOf("?") >= 0 ? "&" : "?") + "ping=1&_=" + Date.now(), { method: "GET" }, 20000);
    var t = await r.text();
    if (r.status === 403) { showToast("Доступ закрыт (403) — в развёртывании укажите Доступ: Все"); return; }
    var j = null; try { j = JSON.parse(t); } catch (e) {}
    if (r.ok && j && j.ok) showToast("Запись настроена");
    else showToast("Apps Script ответил неверно (HTTP " + r.status + ")");
  } catch (e) {
    showToast("Сервер записи недоступен: " + gsheetErrText(e));
  }
}
function fetchGSheetTable(id, sheetName, timeoutMs, gid) {
  return new Promise(function(resolve, reject) {
    var cb = "__gsheetCb" + Date.now() + Math.floor(Math.random() * 1e6);
    var script = document.createElement("script");
    var done = false;
    var timer = setTimeout(function() { finish(new Error("таймаут загрузки Google Таблицы")); }, timeoutMs || 30000);
    function cleanup() {
      clearTimeout(timer);
      try { delete window[cb]; } catch (e) { window[cb] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
      script.onload = null; script.onerror = null;
    }
    function finish(err, table) {
      if (done) return;
      done = true;
      cleanup();
      if (err) reject(err); else resolve(table);
    }
    window[cb] = function(resp) {
      try {
        if (!resp || resp.status === "error" || !resp.table) {
          var msg = "ошибка ответа Google Таблицы (" + sheetName + ")";
          try { if (resp && resp.errors && resp.errors[0]) msg = resp.errors[0].detailed_message || resp.errors[0].message || msg; } catch (e) {}
          throw new Error(msg);
        }
        finish(null, resp.table);
      } catch (e) { finish(e); }
    };
    script.onerror = function() { finish(new Error("не удалось загрузить лист " + sheetName + " (проверьте доступ и интернет)")); };
    var url = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(id) +
      "/gviz/tq?" + (gid ? "gid=" + encodeURIComponent(gid) : "sheet=" + encodeURIComponent(sheetName)) +
      "&headers=0&tqx=out:json;responseHandler:" + cb + "&_=" + Date.now();
    script.src = url;
    document.head.appendChild(script);
  });
}
function sheetTableRows(table) {
  var rawRows = (table && table.rows) || [];
  var rows = [];
  for (var r = 0; r < rawRows.length; r++) {
    var cells = (rawRows[r] && rawRows[r].c) || [], row = [];
    for (var c = 0; c < cells.length; c++) row.push(String(gsheetCellText(cells[c]) || "").trim());
    rows.push(row);
  }
  return rows;
}
function sheetHasHeader(rows, names) {
  if (!rows || !rows.length) return false;
  var first = (rows[0] || []).join(" ");
  for (var i = 0; i < names.length; i++) if (first.indexOf(names[i]) >= 0) return true;
  return false;
}
function sheetTableHasColumn(table, name) {
  var rows = sheetTableRows(table);
  if (!rows.length) return false;
  var first = rows[0] || [];
  for (var i = 0; i < first.length; i++) if (String(first[i] || "").trim() === name) return true;
  return false;
}
function sheetPwaAckIds(table, accepted) {
  var rows = sheetTableRows(table);
  if (!rows.length) return null;
  var head = rows[0] || [];
  var iP = head.indexOf("ДляPWA"), iId = head.indexOf("Идентификатор"), i1 = head.indexOf("Для1С"), iVer = head.indexOf("Версия");
  if (iP < 0 || iId < 0) return null;
  var ids = [], seen = {}, versions = {};
  for (var r = 1; r < rows.length; r++) {
    var row = rows[r] || [];
    if (String(row[iP] || "").trim() !== "1") continue;
    if (i1 >= 0 && String(row[i1] || "").trim() === "1") continue;
    var id = String(row[iId] || "").trim();
    if (!id) continue;
    if (accepted && !accepted[id]) continue;
    if (!seen[id]) { seen[id] = 1; ids.push(id); }
    if (iVer >= 0) versions[id] = String(row[iVer] || "").trim();
  }
  return ids.length ? { ids: ids } : null;
}
function sheetIndexer(rows, hasHeader) {
  var head = hasHeader ? (rows[0] || []) : [];
  return function(name, def) {
    if (hasHeader) { var i = head.indexOf(name); if (i >= 0) return i; }
    return def;
  };
}
function mapGSheetAll(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return [];
  var hasHeader = sheetHasHeader(rows, ["ДатаВыполнения", "ТекстДела", "СтатусДела", "Идентификатор"]);
  var col = sheetIndexer(rows, hasHeader);
  var iDate = col("ДатаВыполнения", 0), iCat = col("Категория", 1), iEmp = col("Исполнитель", 2),
      iTxt = col("ТекстДела", 3), iPrio = col("Приоритет", 4), iStat = col("СтатусДела", 5), iId = col("Идентификатор", 6),
      iRem = col("Напоминание", -1), iRemSent = col("НапоминаниеОтправлено", -1), iCreated = col("Дата", -1), iEnd = col("ДатаОкончания", -1), iRep = col("Повтор", -1);
  var out = [], seen = {};
  for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !row.length) continue;
    var hasAny = false;
    for (var j = 0; j < row.length; j++) if (row[j]) { hasAny = true; break; }
    if (!hasAny) continue;
    var id = row[iId] || genUUID();
    if (seen[id]) continue;
    seen[id] = 1;
    var dRaw = row[iDate] || "";
    var d = parseRuDate(dRaw);
    var dateStr = d ? fmtRuDT(d) : dRaw;
    var status = row[iStat] || "Не начато";
    var prio = row[iPrio] || "Средний";
    if (ENUMS.СтатусыДела.indexOf(status) === -1) status = "Не начато";
    if (ENUMS.ПриоритетыДела.indexOf(prio) === -1) prio = "Средний";
    var remVal = "";
    if (iRem >= 0) {
      var rr = String(row[iRem] || "").trim();
      if (rr && !/^(false|0|нет|no|f)$/i.test(rr)) {
        if (/^(true|1|да|yes|t)$/i.test(rr)) remVal = dateStr;
        else { var rd = parseRuDate(rr); remVal = rd ? fmtRuDT(rd) : rr; }
      }
    }
    var remSent = !!remVal && iRemSent >= 0 && /^(1|true|да|yes|t|истина)$/i.test(String(row[iRemSent] || "").trim());
    var createdStr = dateStr;
    if (iCreated >= 0 && row[iCreated]) { var cd = parseRuDate(row[iCreated]); createdStr = cd ? fmtRuDT(cd) : row[iCreated]; }
    var endStr = "";
    if (iEnd >= 0 && row[iEnd]) { var ed = parseRuDate(row[iEnd]); endStr = ed ? fmtRuDT(ed) : row[iEnd]; }
    out.push({
      Идентификатор: id,
      Дата: createdStr,
      Номер: "",
      Категория: row[iCat] || "Общее",
      КатегорияИд: "",
      Исполнитель: row[iEmp] || "",
      ИсполнительИд: "",
      ТекстДела: row[iTxt] || "",
      ДатаВыполнения: dateStr,
      ДатаОкончания: endStr,
      Повтор: iRep >= 0 ? String(row[iRep] || "").trim() : "",
      Приоритет: prio,
      СтатусДела: status,
      ДляВсех: false,
      Выполнено: status === "Выполнено",
      Напоминание: remVal,
      НапоминаниеОтправлено: remSent
    });
  }
  return out;
}
function mapGSheetNotes(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return [];
  var hasHeader = sheetHasHeader(rows, ["Период", "ТекстЗаписи", "Идентификатор"]);
  var col = sheetIndexer(rows, hasHeader);
  var iPer = col("Период", 0), iTxt = col("ТекстЗаписи", 1), iId = col("Идентификатор", 2);
  var out = [], seen = {};
  for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !row.length) continue;
    var hasAny = false;
    for (var j = 0; j < row.length; j++) if (row[j]) { hasAny = true; break; }
    if (!hasAny) continue;
    var text = row[iTxt] || "";
    var perRaw = row[iPer] || "";
    if (!text && !row[iId] && !perRaw) continue;
    var id = row[iId] || genUUID();
    if (seen[id]) continue;
    seen[id] = 1;
    var d = parseRuDate(perRaw);
    out.push({
      Идентификатор: id,
      Период: d ? fmtRuDT(d) : perRaw,
      ТекстЗаписи: text,
      ПользовательИд: "",
      ПользовательНаименование: "",
      ПеренесеноВДело: false,
      ДатаПереноса: ""
    });
  }
  return out;
}
function mapGSheetVacations(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return [];
  var hasHeader = sheetHasHeader(rows, ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий"]);
  var col = sheetIndexer(rows, hasHeader);
  var iStart = col("ДатаНачала", 0), iEnd = col("ДатаОкончания", 1), iEmp = col("Сотрудник", 2),
      iDays = col("КоличествоДней", 3), iStat = col("Статус", 4), iCom = col("Комментарий", 5), iId = col("Идентификатор", 6);
  var out = [], seen = {};
  for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !row.length) continue;
    var hasAny = false;
    for (var j = 0; j < row.length; j++) if (row[j]) { hasAny = true; break; }
    if (!hasAny) continue;
    var id = row[iId] || genUUID();
    if (seen[id]) continue;
    seen[id] = 1;
    var ds = parseRuDate(row[iStart] || ""), de = parseRuDate(row[iEnd] || "");
    var startStr = ds ? fmtRuDT(ds) : (row[iStart] || "");
    var endStr = de ? fmtRuDT(de) : (row[iEnd] || "");
    var stat = row[iStat] || "Черновик";
    if (ENUMS.СтатусыОтпуска.indexOf(stat) === -1) stat = "Черновик";
    var days = Number(String(row[iDays] || "0").replace(",", ".")) || 0;
    out.push({
      Идентификатор: id,
      Дата: startStr,
      Номер: "",
      Сотрудник: row[iEmp] || "",
      СотрудникИд: "",
      ДатаНачала: startStr,
      ДатаОкончания: endStr,
      КоличествоДней: days,
      Статус: stat,
      Комментарий: row[iCom] || ""
    });
  }
  return out;
}
// Формат листа Expenses (первая строка — заголовки):
// Дата | Номер | ВидРасхода | СуммаРасхода | Описание | Идентификатор | ИдентификаторСтроки
function mapGSheetExpenses(table, changesOnly, incomingOnly) {
  var rows = sheetTableRows(table);
  if (!rows.length) return [];
  var hasHeader = sheetHasHeader(rows, ["Дата", "Номер", "ВидРасхода", "СуммаРасхода", "Описание", "Идентификатор"]);
  var col = sheetIndexer(rows, hasHeader);
  if ((changesOnly || incomingOnly) && hasHeader && col("ДляPWA", -1) >= 0) rows = rows.filter(function(row, idx) {
    if (idx === 0) return true;
    var pending = String(row[col("ДляPWA", -1)] || "").trim() === "1";
    if (!pending) return false;
    var oneC = col("Для1С", -1);
    return oneC < 0 || String(row[oneC] || "").trim() !== "1";
  });
  if (!rows.length) return [];
  hasHeader = sheetHasHeader(rows, ["Дата", "Номер", "ВидРасхода", "СуммаРасхода", "Описание", "Идентификатор"]);
  col = sheetIndexer(rows, hasHeader);
  var iDate = col("Дата", 0), iNum = col("Номер", 1), iType = col("ВидРасхода", 2), iSum = col("СуммаРасхода", 3),
      iDesc = col("Описание", 4), iDoc = col("Идентификатор", 5), iRow = col("ИдентификаторСтроки", 6), iTypeId = col("ВидРасходаИд", -1), iOneC = col("Для1С", -1);
  var docs = {}, order = [];
  for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !row.length) continue;
    var hasAny = false;
    for (var j = 0; j < row.length; j++) if (row[j]) { hasAny = true; break; }
    if (!hasAny) continue;
    var rowId = row[iRow] || "";
    var docId = row[iDoc] || rowId || ("exp-row-" + i);
    var d = parseRuDate(row[iDate] || "");
    var dateStr = d ? fmtRuDT(d) : (row[iDate] || fmtRuDT(getTZNow()));
    var type = row[iType] || "";
    var sum = round2(expNum(row[iSum]));
    if (sum === 0) continue;
    if (!docs[docId]) {
      docs[docId] = { Идентификатор: docId, Дата: dateStr, Номер: row[iNum] || "", Сумма: 0, Содержание: "", Расходы: [] };
      order.push(docId);
    }
    var doc = docs[docId];
    doc.Расходы.push({
      ВидРасхода: iTypeId >= 0 ? (row[iTypeId] || "") : "",
      ВидРасходаНаименование: type,
      СуммаРасхода: sum,
      ДатаПлановаяОплаты: dateStr,
      ДатаФактическаяОплаты: dateStr,
      Идентификатор: rowId || (docId + "-r" + doc.Расходы.length),
      Описание: row[iDesc] || ""
    });
    doc.Сумма = round2(doc.Сумма + sum);
  }
  var out = [];
  order.forEach(function(k) {
    var doc = docs[k], seen = {}, names = [];
    doc.Расходы.forEach(function(r) { var n = String(r.ВидРасходаНаименование || "").trim(); if (n && !seen[n.toLowerCase()]) { seen[n.toLowerCase()] = 1; names.push(n); } });
    doc.Содержание = names.join(", ");
    out.push(doc);
  });
  return out;
}
// Формат листа Buy (первая строка — заголовки):
// Название | Дата | Статус | Товар | Количество | Единица | Место | Куплено | Идентификатор | ИдентификаторСтроки
var BUY_BUY_TRUE = ["true", "1", "да", "yes", "куплено", "✓", "☑", "x", "х"];
function parseBuyLinks(v) {
  if (Array.isArray(v)) return v.map(function(x) { return String(x || "").trim(); }).filter(function(x) { return !!x; });
  var s = String(v == null ? "" : v).trim();
  if (!s) return [];
  var seen = {}, out = [];
  s.split(/[;,\r\n]+/).forEach(function(x) {
    x = String(x || "").trim();
    if (x && !seen[x]) { seen[x] = 1; out.push(x); }
  });
  return out;
}
function mapGSheetBuy(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return [];
  var hasHeader = sheetHasHeader(rows, ["Название", "Товар", "Идентификатор", "ИдентификаторСтроки"]);
  var col = sheetIndexer(rows, hasHeader);
  var iName = col("Название", 0), iDate = col("Дата", 1), iStat = col("Статус", 2), iItem = col("Товар", 3),
      iQty = col("Количество", 4), iUnit = col("Единица", 5), iPlace = col("Место", 6), iBought = col("Куплено", 7),
      iId = col("Идентификатор", 8), iRow = col("ИдентификаторСтроки", 9), iCancel = col("Отменено", 10), iRem = col("Напоминание", -1),
      iRemSent = col("НапоминаниеОтправлено", -1), iLinks = col("Дела", -1);
  var lists = {}, order = [];
  for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || !row.length) continue;
    var hasAny = false;
    for (var j = 0; j < row.length; j++) if (row[j]) { hasAny = true; break; }
    if (!hasAny) continue;
    var id = row[iId] || row[iRow] || ("buy-" + i);
    if (!lists[id]) {
      var d = parseRuDate(row[iDate] || "");
      var st = row[iStat] || "В работе";
      if (st === "Черновик" || ENUMS.СтатусыПокупок.indexOf(st) === -1) st = "В работе";
      var remVal = "";
      if (iRem >= 0) {
        var rrB = String(row[iRem] || "").trim();
        if (rrB && !/^(false|0|нет|no|f)$/i.test(rrB)) {
          if (/^(true|1|да|yes|t)$/i.test(rrB)) remVal = d ? fmtRuDT(d) : (row[iDate] || "");
          else { var rdB = parseRuDate(rrB); remVal = rdB ? fmtRuDT(rdB) : rrB; }
        }
      }
      var remSentB = !!remVal && iRemSent >= 0 && /^(1|true|да|yes|t|истина)$/i.test(String(row[iRemSent] || "").trim());
      lists[id] = { Идентификатор: id, Название: row[iName] || "Новый список", Дата: d ? fmtRuDT(d) : (row[iDate] || ""), Статус: st, Напоминание: remVal, НапоминаниеОтправлено: remSentB, Дела: [], Товары: [] };
      order.push(id);
    }
    if (iLinks >= 0) {
      parseBuyLinks(row[iLinks]).forEach(function(x) { if (lists[id].Дела.indexOf(x) === -1) lists[id].Дела.push(x); });
    }
    var itemName = String(row[iItem] || "").trim();
    var rowId = row[iRow] || "";
    if (!itemName && (!rowId || rowId === id + "-meta")) continue;
    var qty = expNum(row[iQty]);
    var unit = String(row[iUnit] == null ? "" : row[iUnit]).trim();
    var boughtRaw = String(row[iBought] || "").trim().toLowerCase();
    var cancelRaw = String(row[iCancel] || "").trim().toLowerCase();
    var isCanceled = BUY_BUY_TRUE.indexOf(cancelRaw) !== -1;
    lists[id].Товары.push({
      Идентификатор: rowId || (id + "-r" + lists[id].Товары.length),
      Товар: itemName,
      Количество: qty,
      Единица: unit,
      Место: row[iPlace] || "",
      Куплено: !isCanceled && BUY_BUY_TRUE.indexOf(boughtRaw) !== -1,
      Отменено: isCanceled
    });
  }
  return order.map(function(k) { return lists[k]; });
}
var DICT_KINDS = ["employees", "categories", "expenseTypes", "buyPlaces", "buyUnits"];
function dictLocalItems() {
  var out = [];
  DICT_KINDS.forEach(function(kind) {
    ((appSettings.dicts && appSettings.dicts[kind]) || []).forEach(function(v) {
      v = String(v || "").trim();
      if (v && v !== "__new__") out.push({ kind: kind, value: v });
    });
  });
  return out;
}
function dictTableHasValues(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return false;
  var start = 0;
  if (String((rows[0] || [])[0] || "").trim() === "Вид") start = 1;
  for (var i = start; i < rows.length; i++) if (String((rows[i] || [])[0] || "").trim() && String((rows[i] || [])[1] || "").trim()) return true;
  return false;
}
function mergeDictsFromTable(table) {
  var rows = sheetTableRows(table);
  if (!rows.length) return 0;
  var start = 0;
  if (String((rows[0] || [])[0] || "").trim() === "Вид") start = 1;
  var changed = false, count = 0;
  if (!appSettings.dicts || typeof appSettings.dicts !== "object") appSettings.dicts = {};
  for (var i = start; i < rows.length; i++) {
    var row = rows[i] || [];
    var kind = String(row[0] || "").trim(), val = String(row[1] || "").trim();
    if (!kind || !val || val === "__new__" || DICT_KINDS.indexOf(kind) === -1) continue;
    if (!Array.isArray(appSettings.dicts[kind])) appSettings.dicts[kind] = [];
    var key = val.toLowerCase().replace(/ё/g, "е");
    var exists = appSettings.dicts[kind].some(function(x) { return String(x || "").trim().toLowerCase().replace(/ё/g, "е") === key; });
    if (!exists) { appSettings.dicts[kind].push(val); changed = true; count++; }
  }
  if (changed) saveCfg();
  return count;
}
async function pushDictsSnapshot() {
  try {
    if (isSyncPaused()) return false;
    if (!navigator.onLine) return false;
    var url = String(appSettings.gsheetWriteUrl || "").trim();
    if (!url) return false;
    await sendGsPayload(url, { action: "replace", sheet: "Dictionaries", items: dictLocalItems() });
    try { localStorage.removeItem("md_dicts_dirty"); } catch (e) {}
    return true;
  } catch (e) { return false; }
}
function gsheetTableFromHeaderRows(header, rows) {
  var all = [header || []].concat(rows || []);
  return { rows: all.map(function(r) { return { c: (r || []).map(function(v) { return { v: v }; }) }; }) };
}
function fetchGsJsonp(url, params, timeoutMs) {
  return new Promise(function(resolve, reject) {
    var cb = "__gsJsonp" + Date.now() + Math.floor(Math.random() * 1e6);
    var script = document.createElement("script");
    var done = false;
    var timer = setTimeout(function() { finish(new Error("таймаут запроса изменений Google Таблицы")); }, timeoutMs || 12000);
    function cleanup() {
      clearTimeout(timer);
      try { delete window[cb]; } catch (e) { window[cb] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
      script.onload = null; script.onerror = null;
    }
    function finish(err, data) {
      if (done) return;
      done = true;
      cleanup();
      if (err) reject(err); else resolve(data);
    }
    window[cb] = function(resp) {
      if (!resp || resp.ok !== true) { finish(new Error((resp && resp.error) || "ошибка запроса изменений")); return; }
      finish(null, resp);
    };
    script.onerror = function() { finish(new Error("не удалось получить изменения из Google Таблицы")); };
    var q = [];
    params = params || {};
    Object.keys(params).forEach(function(k) { q.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k])); });
    q.push("callback=" + encodeURIComponent(cb));
    q.push("_=" + Date.now());
    script.src = url + (url.indexOf("?") >= 0 ? "&" : "?") + q.join("&");
    document.head.appendChild(script);
  });
}
function preserveReminder(incoming, old) {
  var sNew = String(incoming.Напоминание || ""), sOld = old ? String(old.Напоминание || "") : "";
  var sent = !!incoming.НапоминаниеОтправлено;
  if (old && sNew && sOld === sNew && old.НапоминаниеОтправлено) sent = true;
  incoming.НапоминаниеОтправлено = !!sNew && sent;
}
function preserveNoteFields(incoming, old) {
  if (!old) return;
  if (!incoming.ПользовательИд && old.ПользовательИд) incoming.ПользовательИд = old.ПользовательИд;
  if (!incoming.ПользовательНаименование && old.ПользовательНаименование) incoming.ПользовательНаименование = old.ПользовательНаименование;
  if (old.ПеренесеноВДело) {
    incoming.ПеренесеноВДело = true;
    incoming.ДатаПереноса = old.ДатаПереноса || incoming.ДатаПереноса || "";
  }
}
function upsertById(arr, items, before) {
  (items || []).forEach(function(it) {
    if (!it || !it.Идентификатор) return;
    var id = String(it.Идентификатор);
    var idx = -1;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && String(arr[i].Идентификатор || "") === id) { idx = i; break; }
    }
    if (idx >= 0) {
      if (before) before(it, arr[idx]);
      arr[idx] = it;
    } else {
      if (before) before(it, null);
      arr.unshift(it);
    }
  });
}
function removeIdsFromArray(arr, ids) {
  if (!ids || !ids.length) return;
  var set = {};
  ids.forEach(function(id) { var s = String(id || ""); if (s) set[s] = 1; });
  for (var i = arr.length - 1; i >= 0; i--) {
    if (!arr[i] || set[String(arr[i].Идентификатор || "")]) arr.splice(i, 1);
  }
}
var SHEET_CONFLICTS_KEY = "md_conflicts";
var CONFLICT_FIELDS = {
  All: ["ТекстДела", "ДатаВыполнения", "ДатаОкончания", "Категория", "Исполнитель", "Приоритет", "СтатусДела", "Напоминание", "Повтор"],
  Notes: ["ТекстЗаписи", "Период"],
  Vacations: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий"],
  Expenses: ["Содержание", "Дата", "Сумма", "Номер"],
  Buy: ["Название", "Дата", "Статус", "Напоминание"]
};
function readSheetConflicts() {
  try { var a = JSON.parse(localStorage.getItem(SHEET_CONFLICTS_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function writeSheetConflicts(list) { try { localStorage.setItem(SHEET_CONFLICTS_KEY, JSON.stringify(list || [])); } catch (e) {} }
function findPendingSheetItem(kind, id) {
  var q = readGsQueue();
  for (var i = 0; i < q.length; i++) {
    var x = q[i];
    if (x && (x.kind || "All") === kind && x.action !== "delete" && x.item && String(x.item.Идентификатор || "") === String(id)) return x.item;
  }
  return null;
}
function hasPendingSheetDelete(kind, id) {
  return readGsQueue().some(function(x) {
    return x && (x.kind || "All") === kind && x.action === "delete" && String(x.id || "") === String(id);
  });
}
function hasPendingSheetOperation(kind, id) {
  return readGsQueue().some(function(x) {
    if (!x || (x.kind || "All") !== kind) return false;
    var pendingId = x.action === "delete" ? x.id : (x.item && x.item.Идентификатор);
    return String(pendingId || "") === String(id);
  });
}
function findAppItem(kind, id) {
  var arr = (appData && appData[kind]) || [];
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === String(id)) return arr[i];
  return null;
}
function conflictFieldsDiff(kind, local, remote) {
  var fields = CONFLICT_FIELDS[kind] || [], diffs = [];
  fields.forEach(function(f) {
    var a = String(local && local[f] != null ? local[f] : "").trim();
    var b = String(remote && remote[f] != null ? remote[f] : "").trim();
    if (a !== b) diffs.push(f);
  });
  return diffs;
}
function registerSheetConflict(kind, id, local, remote, fields) {
  var list = readSheetConflicts();
  list = list.filter(function(c) { return !(c && c.kind === kind && String(c.id) === String(id)); });
  list.unshift({ kind: kind, id: String(id), local: local || {}, remote: remote || {}, fields: fields || [], ts: Date.now() });
  if (list.length > 20) list = list.slice(0, 20);
  writeSheetConflicts(list);
  try { setTimeout(function() { if (typeof window !== "undefined" && typeof window.onSyncConflicts === "function") window.onSyncConflicts(); }, 0); } catch (e) {}
}
function filterIncomingConflicts(kind, items) {
  var out = [];
  var deferred = [];
  (items || []).forEach(function(it) {
    if (!it || !it.Идентификатор) return;
    var id = String(it.Идентификатор);
    if (hasPendingSheetDelete(kind, id)) return;
    var pending = findPendingSheetItem(kind, id);
    var unresolved = readSheetConflicts().some(function(c) { return c && c.kind === kind && String(c.id) === id; });
    if (unresolved) { deferred.push(it); return; }
    if (!pending) { out.push(it); return; }
    if (JSON.stringify(pending) === JSON.stringify(it)) { out.push(it); return; }
    var local = findAppItem(kind, id) || pending;
    var diffs = conflictFieldsDiff(kind, local, it);
    if (!diffs.length) { out.push(it); return; }
    var cLocal, cRemote;
    try { cLocal = JSON.parse(JSON.stringify(local)); cRemote = JSON.parse(JSON.stringify(it)); } catch (e) { cLocal = local; cRemote = it; }
    registerSheetConflict(kind, id, cLocal, cRemote, diffs);
    deferred.push(it);
  });
  window.__mdDeferredIncoming = window.__mdDeferredIncoming || {};
  if (deferred.length) window.__mdDeferredIncoming[kind] = deferred;
  return out;
}
function applyIncrementalResponse(kind, resp) {
  if (!resp || resp.serviceReady !== true) return { serviceReady: false, ids: [], deletedIds: [] };
  var header = resp.header || [], rows = resp.rows || [], deleted = (resp.deleted || []).map(function(x) { return String(x || "").trim(); }).filter(function(x) { return !!x; });
  var deletedVersions = resp.deletedVersions || {};
  var table = gsheetTableFromHeaderRows(header, rows);
  var changedIds = [];
  var pulledIds = [];
  var changedVersions = {};
  var deferredIds = {};
  var deferred = window.__mdDeferredIncoming && window.__mdDeferredIncoming[kind] || [];
  deferred.forEach(function(it) { if (it && it.Идентификатор) deferredIds[String(it.Идентификатор)] = 1; });
  var acceptedDeleted = deleted.filter(function(id) { return !hasPendingSheetOperation(kind, id); });
  var deletedSet = {};
  acceptedDeleted.forEach(function(id) { deletedSet[id] = 1; gsDeleteShadow(kind, id); });
  if (kind === "All") {
    var tasks = rows.length ? mapGSheetAll(table) : [];
    tasks.forEach(function(it) { pulledIds.push(it.Идентификатор); });
    if (!Array.isArray(appData.All)) appData.All = [];
    removeIdsFromArray(appData.All, acceptedDeleted);
    var acceptedAll = filterIncomingConflicts("All", tasks.filter(function(it) { return !deletedSet[String(it.Идентификатор)]; }));
    acceptedAll.forEach(function(it) { changedIds.push(it.Идентификатор); });
    upsertById(appData.All, acceptedAll, preserveReminder);
    gsSeedShadows("All", acceptedAll);
  } else if (kind === "Notes") {
    var notes = rows.length ? mapGSheetNotes(table) : [];
    notes.forEach(function(it) { pulledIds.push(it.Идентификатор); });
    if (!Array.isArray(appData.Notes)) appData.Notes = [];
    removeIdsFromArray(appData.Notes, acceptedDeleted);
    var acceptedNotes = filterIncomingConflicts("Notes", notes.filter(function(it) { return !deletedSet[String(it.Идентификатор)]; }));
    acceptedNotes.forEach(function(it) { changedIds.push(it.Идентификатор); });
    upsertById(appData.Notes, acceptedNotes, preserveNoteFields);
    gsSeedShadows("Notes", acceptedNotes);
  } else if (kind === "Vacations") {
    var vacs = rows.length ? mapGSheetVacations(table) : [];
    vacs.forEach(function(it) { pulledIds.push(it.Идентификатор); });
    if (!Array.isArray(appData.Vacations)) appData.Vacations = [];
    removeIdsFromArray(appData.Vacations, acceptedDeleted);
    var acceptedVacs = filterIncomingConflicts("Vacations", vacs.filter(function(it) { return !deletedSet[String(it.Идентификатор)]; }));
    acceptedVacs.forEach(function(it) { changedIds.push(it.Идентификатор); });
    upsertById(appData.Vacations, acceptedVacs);
    gsSeedShadows("Vacations", acceptedVacs);
  } else if (kind === "Expenses") {
    var docs = rows.length ? mapGSheetExpenses(table, false, true) : [];
    var pendingExpenseIds = {};
    docs.forEach(function(it) { if (it && it.Идентификатор) pendingExpenseIds[String(it.Идентификатор)] = 1; });
    var acceptedDocs = filterIncomingConflicts("Expenses", docs.filter(function(it) { return !deletedSet[String(it.Идентификатор)]; }));
    acceptedDocs.forEach(function(it) { changedIds.push(it.Идентификатор); });
    if (!Array.isArray(appData.Expenses)) appData.Expenses = [];
    removeIdsFromArray(appData.Expenses, acceptedDeleted.filter(function(id) { return !pendingExpenseIds[String(id)]; }));
    upsertById(appData.Expenses, acceptedDocs);
  } else if (kind === "Buy") {
    var lists = rows.length ? mapGSheetBuy(table) : [];
    lists.forEach(function(it) { pulledIds.push(it.Идентификатор); });
    if (!Array.isArray(appData.Buy)) appData.Buy = [];
    removeIdsFromArray(appData.Buy, acceptedDeleted);
    var acceptedBuy = filterIncomingConflicts("Buy", lists.filter(function(it) { return !deletedSet[String(it.Идентификатор)]; }));
    acceptedBuy.forEach(function(it) { changedIds.push(it.Идентификатор); });
    upsertById(appData.Buy, acceptedBuy, preserveReminder);
    gsSeedShadows("Buy", acceptedBuy);
  }
  var vCol = header.indexOf("Версия"), idCol = header.indexOf("Идентификатор");
  var deferredNow = (window.__mdDeferredIncoming && window.__mdDeferredIncoming[kind]) || [];
  var deferredNowIds = {};
  deferredNow.forEach(function(it) { if (it && it.Идентификатор) deferredNowIds[String(it.Идентификатор)] = 1; });
  changedIds = changedIds.concat(pulledIds.filter(function(id) { return !hasPendingSheetDelete(kind, id); }));
  changedIds = changedIds.filter(function(id) { return !deferredNowIds[String(id)]; });
  changedIds = changedIds.filter(function(id, i, a) { return a.indexOf(id) === i; });
  if (vCol >= 0 && idCol >= 0) rows.forEach(function(row) { var rid = String(row[idCol] || "").trim(); if (rid && changedIds.indexOf(rid) !== -1) changedVersions[rid] = String(row[vCol] || "").trim(); });
  if (window.__mdDeferredIncoming) delete window.__mdDeferredIncoming[kind];
  var acceptedDeletedVersions = {};
  acceptedDeleted.forEach(function(id) { if (deletedVersions[id]) acceptedDeletedVersions[id] = deletedVersions[id]; });
  return { serviceReady: true, ids: changedIds, deletedIds: acceptedDeleted, versions: changedVersions, deletedVersions: acceptedDeletedVersions };
}
async function applyIncrementalChanges() {
  var url = String(appSettings.gsheetWriteUrl || "").trim();
  if (!url) return { needFull: true, failed: false, serviceNotReady: false };
  var kinds = [];
  if (syncKindEnabled("All")) kinds.push("All", "Notes", "Vacations");
  if (syncKindEnabled("Expenses")) kinds.push("Expenses");
  if (syncKindEnabled("Buy")) kinds.push("Buy");
  if (!kinds.length) return { needFull: false, failed: false, serviceNotReady: false };
  var resps = null;
  syncProgressPhaseAt(0.08, "Загрузка изменений");
  try {
    var all = await fetchGsJsonp(url, { action: "changesAll" }, 20000);
    if (all && all.ok === true && all.sheets) {
      resps = kinds.map(function(kind) {
        return all.sheets[kind] || { ok: false, error: "нет данных листа " + kind };
      });
      syncProgressPhaseAt(0.72, "Загрузка изменений");
    }
  } catch (e) {}
  if (!resps) {
    var incDone = 0;
    resps = await Promise.all(kinds.map(function(kind) {
      return fetchGsJsonp(url, { action: "changes", sheet: kind }, 12000).then(function(r) {
        incDone++; syncProgressPhaseAt(0.15 + 0.55 * incDone / kinds.length, "Загрузка изменений"); return r;
      }, function(e) {
        incDone++; syncProgressPhaseAt(0.15 + 0.55 * incDone / kinds.length, "Загрузка изменений"); throw e;
      });
    }));
  }
  for (var i = 0; i < resps.length; i++) {
    if (!resps[i] || resps[i].ok !== true) throw new Error((resps[i] && resps[i].error) || "ошибка запроса изменений");
    if (resps[i].serviceReady !== true) return { needFull: true, failed: false, serviceNotReady: true };
  }
  syncProgressPhaseAt(0.8, "Применение изменений");
  var acks = [];
  for (var j = 0; j < resps.length; j++) {
    var applied = applyIncrementalResponse(kinds[j], resps[j]);
    if (applied.ids.length || applied.deletedIds.length) {
      acks.push(sendGsPayload(url, { action: "ack", sheet: kinds[j], ids: applied.ids, deletedIds: applied.deletedIds, versions: applied.versions || {}, deletedVersions: applied.deletedVersions || {} }).catch(function() {}));
    }
  }
  if (acks.length) await Promise.all(acks);
  syncProgressPhaseAt(1, "Изменения применены");
  return { needFull: false, failed: false, serviceNotReady: false };
}
async function fullLoadAllSheets(id, expId, expGid, buyId, buyGid, pFrom, pTo) {
  pFrom = pFrom == null ? 4 : pFrom; pTo = pTo == null ? 68 : pTo;
  syncProgressPhase(pFrom, pTo, "Загрузка из Google Таблицы");
  var syncAllOn = appSettings.syncAll !== false, syncExpOn = appSettings.syncExpenses !== false, syncBuyOn = appSettings.syncBuy !== false;
  var totalFetches = (syncAllOn ? 3 : 0) + (expId && syncExpOn ? 1 : 0) + (buyId && syncBuyOn ? 1 : 0), fetchedCount = 0;
  function fetched() { fetchedCount++; syncProgressPhaseAt(totalFetches ? fetchedCount / totalFetches : 1, "Загрузка из Google Таблицы"); }
  function tracked(promise) {
    return promise.then(function(v) { fetched(); return v; }, function(e) { fetched(); throw e; });
  }
  var hadExpenses = Array.isArray(appData.Expenses) && appData.Expenses.length > 0;
  var expPromise = (expId && syncExpOn) ? tracked(fetchGSheetTable(expId, GSHEET_EXPENSES_SHEET, 30000, expGid)).then(function(t) { return { ok: true, list: mapGSheetExpenses(t, hadExpenses, false), table: t }; }, function() { return { ok: false }; }) : Promise.resolve({ ok: false });
  var buyPromise = (buyId && syncBuyOn) ? tracked(fetchGSheetTable(buyId, GSHEET_BUY_SHEET, 30000, buyGid)).then(function(t) { return { ok: true, list: mapGSheetBuy(t), table: t }; }, function() { return { ok: false }; }) : Promise.resolve({ ok: false });
  var tables = syncAllOn ? await Promise.all([
    tracked(fetchGSheetTable(id, "All", 45000)),
    tracked(fetchGSheetTable(id, "Notes", 20000)),
    tracked(fetchGSheetTable(id, "Vacations", 20000))
  ]) : [null, null, null];
  var remSchemaMigrated = false;
  try { remSchemaMigrated = localStorage.getItem("md_rem_schema_ver") === "20261222"; } catch (e) {}
  var allHasRemCol = false;
  var pendingSent = [];
  var all = [], notes = [], vacs = [];
  if (syncAllOn) {
    allHasRemCol = sheetTableHasColumn(tables[0], "Напоминание");
    var allHasRemSentCol = sheetTableHasColumn(tables[0], "НапоминаниеОтправлено");
    all = mapGSheetAll(tables[0]);
    notes = mapGSheetNotes(tables[1]);
    vacs = mapGSheetVacations(tables[2]);
    if (!all.length) throw new Error("в листе All нет данных");
    var rem = {};
    (appData.All || []).forEach(function(t) { if (t && t.Идентификатор && t.Напоминание) rem[t.Идентификатор] = { Напоминание: t.Напоминание, НапоминаниеОтправлено: !!t.НапоминаниеОтправлено }; });
    all.forEach(function(t) {
      var r = rem[t.Идентификатор];
      var sheetRem = String(t.Напоминание || "");
      var sheetSent = !!t.НапоминаниеОтправлено;
      if (sheetRem) {
        t.Напоминание = sheetRem;
        var localSent = !!(r && r.Напоминание === sheetRem && r.НапоминаниеОтправлено);
        t.НапоминаниеОтправлено = !!(sheetSent || localSent);
      } else if (r && (!allHasRemCol || !remSchemaMigrated)) {
        var newRem = t.ДатаВыполнения || r.Напоминание;
        t.Напоминание = newRem;
        t.НапоминаниеОтправлено = !!(newRem && newRem === r.Напоминание && r.НапоминаниеОтправлено);
      } else {
        t.Напоминание = ""; t.НапоминаниеОтправлено = false;
      }
      if (t.Напоминание && t.НапоминаниеОтправлено && !sheetSent) pendingSent.push({ kind: "All", item: t });
    });
    appData.All = all;
    gsSeedShadows("All", all);
    appData.Notes = notes;
    gsSeedShadows("Notes", notes);
    appData.Vacations = vacs;
    gsSeedShadows("Vacations", vacs);
  }
  var ex = await expPromise;
  var acceptedExpIds = null;
  if (ex && ex.ok && Array.isArray(ex.list)) {
    var safeExpenses = filterIncomingConflicts("Expenses", ex.list);
    acceptedExpIds = {};
    safeExpenses.forEach(function(it) { if (it && it.Идентификатор) acceptedExpIds[String(it.Идентификатор)] = 1; });
    if ((!Array.isArray(appData.Expenses) || !appData.Expenses.length) && !readGsQueue().some(function(q) { return (q.kind || "All") === "Expenses"; })) appData.Expenses = safeExpenses;
    else upsertById(appData.Expenses, safeExpenses);
  }
  var buyRem = {};
  (appData.Buy || []).forEach(function(l) {
    if (l && l.Идентификатор && l.Напоминание) buyRem[l.Идентификатор] = { Напоминание: l.Напоминание, НапоминаниеОтправлено: !!l.НапоминаниеОтправлено };
  });
  var bu = await buyPromise;
  var buyHasRemSentCol = false;
  if (bu && bu.ok) {
    var newBuy = bu.list || [];
    var buyHasRemCol = sheetTableHasColumn(bu.table, "Напоминание");
    buyHasRemSentCol = sheetTableHasColumn(bu.table, "НапоминаниеОтправлено");
    newBuy.forEach(function(l) {
      var r = l && buyRem[l.Идентификатор];
      var sheetRem = String(l.Напоминание || "");
      var sheetSent = !!l.НапоминаниеОтправлено;
      if (sheetRem) {
        l.Напоминание = sheetRem;
        var localSentB = !!(r && r.Напоминание === sheetRem && r.НапоминаниеОтправлено);
        l.НапоминаниеОтправлено = !!(sheetSent || localSentB);
      } else if (r && (!buyHasRemCol || !remSchemaMigrated)) {
        var newRemB = l.Дата || r.Напоминание;
        l.Напоминание = newRemB;
        l.НапоминаниеОтправлено = !!(newRemB && newRemB === r.Напоминание && r.НапоминаниеОтправлено);
      } else {
        l.Напоминание = ""; l.НапоминаниеОтправлено = false;
      }
      if (l.Напоминание && l.НапоминаниеОтправлено && !sheetSent) pendingSent.push({ kind: "Buy", item: l });
    });
    appData.Buy = newBuy;
    gsSeedShadows("Buy", newBuy);
  }
  var ackWriteUrl = String(appSettings.gsheetWriteUrl || "").trim();
  if (ackWriteUrl) {
    var acceptedAllIds = {}, acceptedNotesIds = {}, acceptedVacIds = {}, acceptedBuyIds = {};
    all.forEach(function(it) { if (it && it.Идентификатор) acceptedAllIds[String(it.Идентификатор)] = 1; });
    notes.forEach(function(it) { if (it && it.Идентификатор) acceptedNotesIds[String(it.Идентификатор)] = 1; });
    vacs.forEach(function(it) { if (it && it.Идентификатор) acceptedVacIds[String(it.Идентификатор)] = 1; });
    if (bu && bu.ok && Array.isArray(bu.list)) bu.list.forEach(function(it) { if (it && it.Идентификатор) acceptedBuyIds[String(it.Идентификатор)] = 1; });
    var ackJobs = [];
    function addAckJob(kind, table, accepted) {
      var a = sheetPwaAckIds(table, accepted);
      if (a) ackJobs.push({ kind: kind, ids: a.ids, versions: a.versions || {} });
    }
    if (syncAllOn) {
      addAckJob("All", tables[0], acceptedAllIds);
      addAckJob("Notes", tables[1], acceptedNotesIds);
      addAckJob("Vacations", tables[2], acceptedVacIds);
    }
    if (syncExpOn && ex && ex.ok && ex.table && acceptedExpIds) addAckJob("Expenses", ex.table, acceptedExpIds);
    if (syncBuyOn && bu && bu.ok && bu.table) addAckJob("Buy", bu.table, acceptedBuyIds);
    if (ackJobs.length) {
      await Promise.all(ackJobs.map(function(a) {
        return sendGsPayload(ackWriteUrl, { action: "ack", sheet: a.kind, ids: a.ids, deletedIds: [], versions: a.versions, deletedVersions: {} }).catch(function() {});
      }));
    }
  }
  if (allHasRemCol && allHasRemSentCol && !remSchemaMigrated) { try { localStorage.setItem("md_rem_schema_ver", "20261222"); } catch (e) {} }
  syncProgressPhaseAt(1, "Загрузка из Google Таблицы");
  return pendingSent;
}
async function fullSyncAndEnsure(id, expId, expGid, buyId, buyGid, pFrom, pTo) {
  var pendingSent = await fullLoadAllSheets(id, expId, expGid, buyId, buyGid, pFrom, pTo);
  var writeUrl = String(appSettings.gsheetWriteUrl || "").trim();
  if (writeUrl) {
    syncProgressAdvance(Math.min(72, (pTo == null ? 68 : pTo) + 4), "Проверка структуры таблицы");
    try { await sendGsPayload(writeUrl, { action: "ensure" }); } catch (e) {}
  }
  if (pendingSent && pendingSent.length) pendingSent.forEach(function(x) { if (typeof queueSheetUpsert === "function") queueSheetUpsert(x.kind, x.item); });
  try {
    localStorage.setItem("md_inc_ver", "20261221inc1");
    localStorage.setItem("md_inc_src", [appSettings.syncAll !== false ? 1 : 0, appSettings.syncExpenses !== false ? 1 : 0, appSettings.syncBuy !== false ? 1 : 0, id, expId, expGid, buyId, buyGid].join("|"));
  } catch (e) {}
}
function syncSheetData(manual) {
  if (isSyncPaused()) {
    if (manual && typeof showToast === "function") showToast("Синхронизация приостановлена");
    if (typeof refreshConnBadge === "function") refreshConnBadge(true);
    return Promise.resolve(false);
  }
  if (activeSyncPromise) return activeSyncPromise;
  var p = syncSheetDataImpl(manual);
  activeSyncPromise = p;
  p.then(function() { if (activeSyncPromise === p) activeSyncPromise = null; }, function() { if (activeSyncPromise === p) activeSyncPromise = null; });
  return p;
}
async function syncSheetDataImpl(manual) {
  if (syncBusy) return false;
  if (mdIsLocked()) return false;
  if (!anySyncEnabled()) { if (manual && typeof showToast === "function") showToast("Синхронизация выключена"); return false; }
  if (!manual && isUiBusyForBackground()) return false;
  if (!manual && typeof pendingSwipes !== "undefined" && pendingSwipes.length) return false;
  var netOk = await probeNetwork(2200);
  if (!netOk || !navigator.onLine) {
    onlineMode = false;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    refreshConnBadge(true);
    if (manual && typeof showToast === "function") showToast("Медленный интернет — офлайн-режим");
    return false;
  }
  var syncAllOn = appSettings.syncAll !== false, syncExpOn = appSettings.syncExpenses !== false, syncBuyOn = appSettings.syncBuy !== false;
  var id = syncAllOn ? parseGSheetId(appSettings.gsheetUrl || GSHEET_DEFAULT_URL) : "";
  if (syncAllOn && !id) return false;
  var expId = syncExpOn ? parseGSheetId(appSettings.gsheetExpensesUrl || GSHEET_EXPENSES_DEFAULT_URL) : "";
  var expGid = syncExpOn ? parseGSheetGid(appSettings.gsheetExpensesUrl || GSHEET_EXPENSES_DEFAULT_URL) : "";
  var buyId = syncBuyOn ? parseGSheetId(appSettings.gsheetBuyUrl || GSHEET_BUY_DEFAULT_URL) : "";
  var buyGid = syncBuyOn ? parseGSheetGid(appSettings.gsheetBuyUrl || GSHEET_BUY_DEFAULT_URL) : "";
  syncBusy = true; onlineMode = false;
  try { document.body.classList.add("syncing"); } catch (e) {}
  var hadQueue = readGsQueue().some(function(x) { return syncKindEnabled(x.kind || "All"); });
  var syncOk = false;
  if (typeof updateTaskStatusNote === "function") updateTaskStatusNote(hadQueue ? "Отправка изменений…" : "Загрузка из Google Таблицы…");
  try {
    syncProgressStart(hadQueue ? "upload" : "download", hadQueue ? "Выгрузка изменений" : "Загрузка из Google Таблицы");
    refreshConnBadge(true);
    var incVer = "20261221inc1";
    var srcSig = [syncAllOn ? 1 : 0, syncExpOn ? 1 : 0, syncBuyOn ? 1 : 0, id, expId, expGid, buyId, buyGid].join("|");
    var prevVer = "", prevSrc = "";
    try { prevVer = localStorage.getItem("md_inc_ver") || ""; prevSrc = localStorage.getItem("md_inc_src") || ""; } catch (e) {}
    var needInitial = prevVer !== incVer || prevSrc !== srcSig;
    if (needInitial) await fullSyncAndEnsure(id, expId, expGid, buyId, buyGid, 4, 68);
    var incFailTs = 0;
    try { incFailTs = Number(localStorage.getItem("md_inc_fail_ts") || 0); } catch (e) {}
    var skipInc = !manual && incFailTs > 0 && (Date.now() - incFailTs < 5 * 60 * 1000);
    if (!skipInc) {
      syncProgressPhase(needInitial ? 74 : 8, needInitial ? 88 : 80, "Загрузка изменений");
      var inc = { needFull: false, failed: false, serviceNotReady: false };
      try {
        inc = await applyIncrementalChanges();
      } catch (e) {
        inc = { needFull: true, failed: true, serviceNotReady: false };
        try { localStorage.setItem("md_inc_fail_ts", String(Date.now())); } catch (e2) {}
      }
      if (inc.needFull) {
        if (!needInitial) await fullSyncAndEnsure(id, expId, expGid, buyId, buyGid, 10, 68);
        if (inc.serviceNotReady && !inc.failed) {
          syncProgressPhase(74, 88, "Загрузка изменений");
          try {
            var inc2 = await applyIncrementalChanges();
            if (!inc2.needFull) { try { localStorage.removeItem("md_inc_fail_ts"); } catch (e3) {} }
          } catch (e4) {
            try { localStorage.setItem("md_inc_fail_ts", String(Date.now())); } catch (e5) {}
          }
        }
      } else {
        try { localStorage.removeItem("md_inc_fail_ts"); } catch (e6) {}
      }
    } else if (!needInitial) {
      var fallbackTs = 0;
      try { fallbackTs = Number(localStorage.getItem("md_inc_full_fallback_ts") || 0); } catch (eFb) {}
      if (!fallbackTs || Date.now() - fallbackTs > 5 * 60 * 1000) {
        try { localStorage.setItem("md_inc_full_fallback_ts", String(Date.now())); } catch (eFb2) {}
        await fullSyncAndEnsure(id, expId, expGid, buyId, buyGid, 10, 68);
      }
    }
    // Pull and acknowledge accepted remote changes before retrying our queue.
    // The writer rejects overwrites while the opposite side still has an unacknowledged row.
    if (readGsQueue().length) scheduleBackgroundFlush();
    syncProgressPhase(90, 97, "Загрузка справочников");
    var localDictItems = dictLocalItems();
    var dictsDirty = false, dictFetchTs = 0, dictSynced = false;
    try {
      dictsDirty = localStorage.getItem("md_dicts_dirty") === "1";
      dictFetchTs = Number(localStorage.getItem("md_dict_fetch_ts") || 0);
      dictSynced = localStorage.getItem("md_dicts_synced") === "1";
    } catch (e) {}
    var needDictFetch = manual || dictsDirty || !dictSynced || (Date.now() - dictFetchTs > 5 * 60 * 1000);
    if (needDictFetch && syncAllOn) {
      var dictRes = await fetchGSheetTable(id, "Dictionaries", 20000).then(function(t) { return { ok: true, table: t }; }, function() { return { ok: false }; });
      syncProgressPhaseAt(0.5, "Загрузка справочников");
      var dictHas = false, dictMerged = 0;
      if (dictRes && dictRes.ok && dictRes.table) {
        dictHas = dictTableHasValues(dictRes.table);
        if (dictHas) dictMerged = mergeDictsFromTable(dictRes.table);
      }
      try {
        localStorage.setItem("md_dict_fetch_ts", String(Date.now()));
        if (dictRes && dictRes.ok) localStorage.setItem("md_dicts_synced", "1");
      } catch (e) {}
      if (localDictItems.length && (dictsDirty || !dictHas)) {
        syncProgressPhaseAt(0.7, "Отправка справочников");
        await pushDictsSnapshot();
      }
      syncProgressPhaseAt(1, "Справочники загружены");
    } else if (localDictItems.length && dictsDirty) {
      syncProgressPhaseAt(0.7, "Отправка справочников");
      await pushDictsSnapshot();
      syncProgressPhaseAt(1, "Справочники загружены");
    }
    saveSt();
    var now = Date.now();
    localStorage.setItem("md_sheet_ts", String(now));
    localStorage.setItem("md_sync_ts", String(now));
    lastStaleLockAt = 0;
    onlineMode = true;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (typeof updateReminderBadge === "function") updateReminderBadge();
    if (typeof checkDueReminders === "function") checkDueReminders();
    if (appSettings.pushEnabled && typeof schedulePushSync === "function") schedulePushSync();
    if (!isUiBusyForBackground()) {
      if (currentTab === "Today" && typeof refreshTodayBackground === "function") refreshTodayBackground();
      else if (["Today", "All", "Notes", "Vacations", "Expenses", "Buy"].indexOf(currentTab) !== -1) renderCurrentTab();
    }
    syncProgressSet(100, "Готово");
    pushSyncHistory("download", true, "Данные обновлены · дел " + (appData.All || []).length + ", расходов " + (appData.Expenses || []).length);
    syncOk = true;
    return true;
  } catch (e) {
    onlineMode = false;
    if (!manual) bgSyncFailTs = Date.now();
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    pushSyncHistory("download", false, "Ошибка загрузки: " + ((e && e.message) || e));
    return false;
  } finally {
    syncBusy = false;
    syncProgressFinish(syncOk);
    try { document.body.classList.remove("syncing"); } catch (e) {}
    if (manual) { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} }
    if (window.__initialSyncPending) {
      window.__initialSyncPending = false;
      try {
        if (typeof renderCurrentTab === "function" && typeof currentTab !== "undefined" && currentTab !== "Settings" && (!appData[currentTab] || !appData[currentTab].length)) renderCurrentTab();
      } catch (e) {}
    }
    refreshConnBadge(true);
    try {
      if (readGsQueue().length && navigator.onLine && !isSyncPaused() && !gsFlushPromise && !gsFlushBusy) scheduleBackgroundFlush(800);
    } catch (eQ) {}
  }
}
var syncTimer = null, reminderTimer = null, swRegPromise = null;
function registerAppSW() {
  if (!("serviceWorker" in navigator)) return;
  if (!swRegPromise) {
    var hadController = !!navigator.serviceWorker.controller;
    var swReloading = false;
    swRegPromise = navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function(reg) {
      if (reg && "periodicSync" in reg) {
        try { reg.periodicSync.register("sheet-sync", { minInterval: 15 * 60 * 1000 }).catch(function() {}); } catch (e) {}
      }
      function kickUpdate() { try { if (reg && navigator.onLine) reg.update().catch(function() {}); } catch (e) {} }
      kickUpdate();
      document.addEventListener("visibilitychange", function() { if (document.visibilityState === "visible") kickUpdate(); });
      window.addEventListener("online", kickUpdate);
      setTimeout(kickUpdate, 15000);
      if (reg && reg.waiting) { try { reg.waiting.postMessage({ type: "skip-waiting" }); } catch (e) {} }
      if (reg && reg.addEventListener) reg.addEventListener("updatefound", function() {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", function() {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            try { nw.postMessage({ type: "skip-waiting" }); } catch (e) {}
            kickUpdate();
          }
        });
      });
      return reg;
    }).catch(function() { return null; });
    if (navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener("controllerchange", function() {
        if (!hadController || swReloading) return;
        var ovL = document.getElementById("lockOverlay");
        if ((typeof hasFace === "function" && hasFace()) || (typeof hasPin === "function" && hasPin()) || (ovL && ovL.classList.contains("show")) || document.documentElement.classList.contains("lock-open")) return;
        swReloading = true;
        try { window.location.reload(); } catch (e) {}
      });
      navigator.serviceWorker.addEventListener("message", function(ev) {
        if (ev && ev.data && ev.data.type === "sheet-sync") { syncSheetData(false); if (typeof checkDueReminders === "function") checkDueReminders(); }
        else if (ev && ev.data && ev.data.type === "open-reminder") requestOpenReminder(ev.data.kind || "All", ev.data.id || "");
        else if (ev && ev.data && ev.data.type === "pushsubscriptionchange" && appSettings.pushEnabled) { try { enablePushNotifications(); } catch (e) {} }
      });
    }
  }
  return swRegPromise;
}
function startSyncLoop() {
  registerAppSW();
  probeNetwork(2200).then(function(ok) {
    if (!ok) { onlineMode = false; if (typeof updateTaskStatusNote === "function") updateTaskStatusNote(); refreshConnBadge(true); }
  });
  window.addEventListener("online", function() {
    probeNetwork(2200).then(function(ok) {
      if (ok) syncSheetData(false);
      else { onlineMode = false; refreshConnBadge(true); }
    });
  });
  window.addEventListener("offline", function() {
    onlineMode = false; netWeak = false;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    refreshConnBadge(true);
  });
  function bgSyncTick() {
    if (mdIsLocked()) return;
    if (isSyncPaused()) {
      if (typeof refreshConnBadge === "function") refreshConnBadge(true);
      if (typeof checkDueReminders === "function") checkDueReminders();
      return;
    }
    if (typeof anySyncEnabled === "function" && !anySyncEnabled()) {
      if (typeof checkDueReminders === "function") checkDueReminders();
      return;
    }
    if (!navigator.onLine || syncBusy) return;
    if (bgSyncFailTs && Date.now() - bgSyncFailTs < 45000) return;
    if (Date.now() - sheetLastTs() > GSHEET_STALE_MS) {
      syncSheetData(false);
    }
    if (typeof checkDueReminders === "function") checkDueReminders();
  }
  document.addEventListener("visibilitychange", function() {
    document.body.classList.toggle("app-hidden", !!document.hidden);
    if (!document.hidden) { bgSyncTick(); }
  });
  window.addEventListener("focus", bgSyncTick);
  window.addEventListener("pageshow", bgSyncTick);
  document.addEventListener("resume", bgSyncTick);
  document.body.classList.toggle("app-hidden", !!document.hidden);
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(function() { if (!document.hidden) bgSyncTick(); }, 45000);
  if (reminderTimer) clearInterval(reminderTimer);
  reminderTimer = setInterval(function() { if (!document.hidden && !mdIsLocked() && typeof checkDueReminders === "function") checkDueReminders(); }, 30000);
  if (window.__mdThemeTimer) clearInterval(window.__mdThemeTimer);
  window.__mdThemeTimer = setInterval(function() {
    if (document.hidden) return;
    var eff = resolveEffectiveTheme();
    if (document.documentElement.getAttribute("data-theme") !== eff) applyThemeDynamic(false);
  }, 30000);
}
// ---------- Повторяющиеся дела и дата окончания ----------
var REPEAT_OPTIONS = ["", "Ежедневно", "По будням", "Еженедельно", "Ежемесячно", "Ежегодно"];
function shiftTaskEndAfterDateChange(oldExec, oldEnd, newExec) {
  if (!oldEnd || !oldExec || !newExec) return "";
  var oe = parseRuDate(oldExec), ee = parseRuDate(oldEnd), ne = parseRuDate(newExec);
  if (!oe || !ee || !ne) return "";
  var dur = ee.getTime() - oe.getTime();
  if (!(dur > 0)) return "";
  return fmtRuDT(new Date(ne.getTime() + dur));
}
function repeatLabel(v) {
  v = String(v || "").trim();
  return v || "Не повторять";
}
function nextRepeatDateStr(srcStr, repeat) {
  repeat = String(repeat || "").trim();
  if (!repeat) return "";
  var d = parseRuDate(srcStr) || getTZNow();
  var next = new Date(d.getTime());
  if (repeat === "Ежедневно") next.setDate(next.getDate() + 1);
  else if (repeat === "По будням") {
    do { next.setDate(next.getDate() + 1); } while (next.getDay() === 0 || next.getDay() === 6);
  } else if (repeat === "Еженедельно") next.setDate(next.getDate() + 7);
  else if (repeat === "Ежемесячно") {
    var day = next.getDate();
    next.setDate(1); next.setMonth(next.getMonth() + 1);
    var last = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(day, last));
  } else if (repeat === "Ежегодно") {
    var dayY = next.getDate(), monY = next.getMonth();
    next.setDate(1); next.setFullYear(next.getFullYear() + 1);
    var lastY = new Date(next.getFullYear(), monY + 1, 0).getDate();
    next.setMonth(monY); next.setDate(Math.min(dayY, lastY));
  } else return "";
  return fmtRuDT(next);
}
function createNextRecurringTask(src) {
  if (!src || !String(src.Повтор || "").trim()) return null;
  var nextVal = nextRepeatDateStr(src.ДатаВыполнения, src.Повтор);
  if (!nextVal) return null;
  var oldD = parseRuDate(src.ДатаВыполнения), newD = parseRuDate(nextVal);
  var oldTs = oldD ? oldD.getTime() : 0, newTs = newD ? newD.getTime() : 0;
  var delta = (oldTs && newTs) ? (newTs - oldTs) : 0;
  var nextEnd = "";
  if (src.ДатаОкончания) {
    var oldE = parseRuDate(src.ДатаОкончания);
    if (oldE) {
      var dur = oldE.getTime() - oldTs;
      var newE = new Date(newTs + (dur > 0 ? dur : 0));
      nextEnd = fmtRuDT(newE);
    }
  }
  var nextRem = "";
  if (src.Напоминание) {
    var oldR = parseRuDate(src.Напоминание);
    nextRem = oldR && delta ? fmtRuDT(new Date(oldR.getTime() + delta)) : nextVal;
  }
  var now = getTZNow();
  var copy = {
    Идентификатор: genUUID(),
    Дата: fmtRuDT(now),
    ДатаВыполнения: nextVal,
    ДатаОкончания: nextEnd,
    Категория: src.Категория || "Общее",
    Исполнитель: src.Исполнитель || "",
    ТекстДела: String(src.ТекстДела || "").slice(0, 1000),
    Приоритет: src.Приоритет || "Средний",
    СтатусДела: "Не начато",
    Повтор: src.Повтор || "",
    Напоминание: nextRem,
    НапоминаниеОтправлено: false
  };
  if (!Array.isArray(appData.All)) appData.All = [];
  appData.All.push(copy);
  return copy;
}
function spawnNextRecurringForTask(item) {
  if (!item || !String(item.Повтор || "").trim()) return null;
  if (item.СтатусДела !== "Выполнено") return null;
  var next = createNextRecurringTask(item);
  if (next) {
    try { saveSt(); } catch (e) {}
    try { if (typeof queueSheetUpsert === "function") queueSheetUpsert("All", next); } catch (e2) {}
    try { if (typeof checkDueReminders === "function") checkDueReminders(); } catch (e3) {}
  }
  return next;
}
// ---------- Уведомления и бейдж иконки ----------
function reminderDateStr(v) {
  var d = parseRuDate(v); if (!d) return "";
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
function reminderTargetActive(t, kind) {
  if (!t || t.Удалена) return false;
  if (kind === "Buy") {
    var st = t.Статус && t.Статус !== "Черновик" ? t.Статус : "В работе";
    return st !== "Завершен" && st !== "Отменен";
  }
  return t.СтатусДела !== "Выполнено" && t.СтатусДела !== "Отменено";
}
function todayReminderCount() {
  var now = getTZNow(), today = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate()), n = 0;
  function dueNowOrOverdue(v) {
    var d = reminderDateStr(v);
    return !!d && d <= today;
  }
  (appData.All || []).forEach(function(t) { if (reminderTargetActive(t, "All") && t.Напоминание && dueNowOrOverdue(t.Напоминание)) n++; });
  (appData.Buy || []).forEach(function(l) { if (reminderTargetActive(l, "Buy") && l.Напоминание && dueNowOrOverdue(l.Напоминание)) n++; });
  return n;
}
function updateReminderBadge() {
  var n = todayReminderCount();
  try {
    if (navigator.setAppBadge) { if (n > 0) navigator.setAppBadge(n).catch(function() {}); else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function() {}); }
  } catch (e) {}
  return n;
}
var __audioCtx = null;
function unlockAudio() {
  try {
    if (!__audioCtx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) __audioCtx = new AC(); }
    if (__audioCtx && __audioCtx.state === "suspended") __audioCtx.resume().catch(function() {});
  } catch (e) {}
}
document.addEventListener("pointerdown", function() { unlockAudio(); }, { passive: true, capture: true });
function playReminderSound() {
  try {
    unlockAudio();
    var ctx = __audioCtx; if (!ctx) return;
    var notes = [880, 1108.73, 1318.51, 1760];
    notes.forEach(function(freq, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.value = freq;
      var t0 = ctx.currentTime + i * 0.13;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.46);
    });
    setTimeout(function() {
      try {
        var o2 = ctx.createOscillator(), g2 = ctx.createGain();
        o2.type = "sine"; o2.frequency.value = 2637.02;
        var t1 = ctx.currentTime + 0.02;
        g2.gain.setValueAtTime(0.0001, t1); g2.gain.exponentialRampToValueAtTime(0.12, t1 + 0.02); g2.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.6);
        o2.connect(g2); g2.connect(ctx.destination); o2.start(t1); o2.stop(t1 + 0.65);
      } catch (e) {}
    }, 520);
  } catch (e) {}
}
function notifyPermissionRequest() {
  try {
    if (!("Notification" in window)) return Promise.resolve(false);
    if (Notification.permission === "granted") return Promise.resolve(true);
    if (Notification.permission === "denied") return Promise.resolve(false);
    return Notification.requestPermission().then(function(p) { return p === "granted"; }).catch(function() { return false; });
  } catch (e) { return Promise.resolve(false); }
}
function fireTaskReminder(t, kind) {
  kind = kind || "All";
  var title = "", body = "";
  if (kind === "Buy") {
    title = String(t.Название || "Новый список");
    var goods = (t.Товары || []).filter(function(x) { return x && !x.Куплено && !x.Отменено; });
    var places = [], seen = {};
    goods.forEach(function(x) { var p = String(x.Место || "").trim(); if (p && !seen[p]) { seen[p] = 1; places.push(p); } });
    var n = goods.length;
    var word = (n % 10 === 1 && n % 100 !== 11) ? "пункт" : ((n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? "пункта" : "пунктов");
    body = n ? ("Осталось выполнить: " + n + " " + word + (places.length ? " (" + places.join(", ") + ")" : "")) : "Все пункты выполнены или список пуст";
  } else {
    title = String(t.Категория || "Дело");
    body = String(t.ТекстДела || "Напоминание");
  }
  var opts = { body: body, icon: "icon-192.png", badge: "icon-192.png", tag: "rem-" + kind + "-" + t.Идентификатор, renotify: true, data: { id: t.Идентификатор, kind: kind } };
  function fallbackNotify() {
    try {
      var n = new Notification(title, opts);
      n.onclick = function() { try { window.focus(); } catch (e) {} try { requestOpenReminder(kind, t.Идентификатор); } catch (e) {} try { n.close(); } catch (e) {} };
    } catch (e) {}
  }
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function(reg) {
        try { reg.showNotification(title, opts).catch(fallbackNotify); } catch (e) { fallbackNotify(); }
      }).catch(fallbackNotify);
    } else if ("Notification" in window && Notification.permission === "granted") {
      fallbackNotify();
    }
  } catch (e) {}
  playReminderSound();
  try { if (typeof showToast === "function") showToast("🔔 " + (kind === "Buy" ? title : body)); } catch (e) {}
}
function reminderTextsCore(kind, item) {
  kind = kind || "All"; item = item || {};
  if (kind === "Buy") {
    var goods = (item.Товары || []).filter(function(x) { return x && !x.Куплено && !x.Отменено; });
    var places = [], seen = {};
    goods.forEach(function(x) { var p = String(x.Место || "").trim(); if (p && !seen[p]) { seen[p] = 1; places.push(p); } });
    var n = goods.length;
    var word = (n % 10 === 1 && n % 100 !== 11) ? "пункт" : ((n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? "пункта" : "пунктов");
    return { title: String(item.Название || "Новый список"), body: n ? ("Осталось выполнить: " + n + " " + word + (places.length ? " (" + places.join(", ") + ")" : "")) : "Все пункты выполнены или список пуст" };
  }
  return { title: String(item.Категория || "Дело"), body: String(item.ТекстДела || "Напоминание") };
}
var pushSyncTimer = null, pushSyncInFlight = false, pushSyncPending = false;
function getPushClientId() {
  var id = "";
  try { id = localStorage.getItem("md_push_client") || ""; } catch (e) {}
  if (!id) { id = genUUID(); try { localStorage.setItem("md_push_client", id); } catch (e) {} }
  return id;
}
function pushBaseUrl() { return String(appSettings.pushUrl || "").trim().replace(/\/+$/, ""); }
function urlB64ToU8(base64) {
  var pad = "=".repeat((4 - (String(base64 || "").length % 4)) % 4);
  var b64 = String(base64 || "").replace(/-/g, "+").replace(/_/g, "/") + pad;
  var raw = atob(b64), out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function collectPushReminders() {
  var out = [], now = Date.now();
  function addList(kind, list) {
    (list || []).forEach(function(item) {
      if (!reminderTargetActive(item, kind) || !item.Напоминание || item.НапоминаниеОтправлено) return;
      var d = parseRuDate(item.Напоминание); if (!d) return;
      var due = d.getTime();
      if (due < now - 24 * 3600 * 1000) return;
      var tb = reminderTextsCore(kind, item);
      var itemId = String(item.Идентификатор || "");
      out.push({ id: kind + ":" + itemId + ":" + due, kind: kind, itemId: itemId, due: new Date(due).toISOString(), dueTs: due, title: tb.title, body: tb.body, tag: "rem-" + kind + "-" + itemId });
    });
  }
  addList("All", appData.All);
  addList("Buy", appData.Buy);
  return out;
}
function pushNormalizedReminders() {
  var rem = collectPushReminders();
  rem.sort(function(a, b) { return String(a.id || "").localeCompare(String(b.id || "")); });
  return rem;
}
function pushSignatureFor(base, clientId, tz, reminders) {
  return simpleHash(String(base || "") + "|" + String(clientId || "") + "|" + String(tz) + "|" + JSON.stringify(reminders || []));
}
function pushGetSyncedSig() { try { return localStorage.getItem("md_push_sig") || ""; } catch (e) { return ""; } }
function pushSetSyncedSig(sig) {
  try { if (sig) localStorage.setItem("md_push_sig", sig); else localStorage.removeItem("md_push_sig"); } catch (e) {}
}
function buildPushRequest() {
  var base = pushBaseUrl(), clientId = getPushClientId();
  var tz = Math.round(-new Date().getTimezoneOffset() / 60 * 100) / 100;
  var reminders = pushNormalizedReminders();
  return { base: base, clientId: clientId, timezone: tz, reminders: reminders, sig: pushSignatureFor(base, clientId, tz, reminders) };
}
function schedulePushSync() {
  if (isSyncPaused()) return;
  if (!appSettings.pushEnabled || !pushBaseUrl()) return;
  if (pushSyncTimer) clearTimeout(pushSyncTimer);
  pushSyncTimer = setTimeout(function() {
    pushSyncTimer = null;
    if (isUiBusyForBackground()) { schedulePushSync(); return; }
    var run = function() {
      if (isUiBusyForBackground()) { schedulePushSync(); return; }
      pushSyncNow();
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 0);
  }, 1500);
}
async function pushSyncNow() {
  if (isSyncPaused()) return false;
  if (!appSettings.pushEnabled) return false;
  var req = buildPushRequest();
  if (!req.base) return false;
  try {
    var vapidStored = "";
    try { vapidStored = localStorage.getItem("md_push_vapid") || ""; } catch (eV) {}
    if (vapidStored) {
      var pcfg = await caches.open("md-push-config");
      await pcfg.put("./__push_cfg__", new Response(JSON.stringify({ base: req.base, clientId: req.clientId, vapid: vapidStored, timezone: req.timezone, ua: navigator.userAgent }), { headers: { "Content-Type": "application/json" } }));
    }
  } catch (eCfg2) {}
  if (req.sig === pushGetSyncedSig()) return true;
  if (pushSyncInFlight) { pushSyncPending = true; return false; }
  pushSyncInFlight = true;
  try {
    var res = await fetch(req.base + "/reminders", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: req.clientId, timezone: req.timezone, reminders: req.reminders, updatedAt: Date.now() }),
      keepalive: true
    });
    if (res && res.ok) { pushSetSyncedSig(req.sig); return true; }
    return false;
  } catch (e) { return false; }
  finally {
    pushSyncInFlight = false;
    if (pushSyncPending) { pushSyncPending = false; schedulePushSync(); }
  }
}
async function enablePushNotifications() {
  if (typeof showToast !== "function") return;
  var base = pushBaseUrl();
  if (!base) { showToast("Укажите URL push-сервера"); return; }
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { showToast("Push не поддерживается устройством"); return; }
  try {
    var perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm !== "granted") { showToast("Разрешите уведомления в браузере"); return; }
    var reg = await navigator.serviceWorker.ready;
    var keyB64 = "";
    try { keyB64 = localStorage.getItem("md_push_vapid") || ""; } catch (e) {}
    if (!keyB64) {
      var kr = await fetch(base + "/vapid-public-key");
      if (!kr.ok) throw new Error("vapid key " + kr.status);
      var kj = await kr.json();
      keyB64 = kj.key || kj.publicKey || "";
      if (!keyB64) throw new Error("empty vapid key");
      try { localStorage.setItem("md_push_vapid", keyB64); } catch (e) {}
    }
    var sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToU8(keyB64) });
    var req = buildPushRequest();
    try {
      var ccfg = await caches.open("md-push-config");
      await ccfg.put("./__push_cfg__", new Response(JSON.stringify({ base: base, clientId: req.clientId, vapid: keyB64, timezone: req.timezone, ua: navigator.userAgent }), { headers: { "Content-Type": "application/json" } }));
    } catch (eCfg) {}
    var res = await fetch(base + "/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: req.clientId, subscription: sub, timezone: req.timezone, reminders: req.reminders, ua: navigator.userAgent })
    });
    if (!res.ok) throw new Error("subscribe " + res.status);
    appSettings.pushEnabled = true; saveCfg();
    pushSetSyncedSig(req.sig);
    showToast("Push-уведомления включены");
    if (typeof currentTab !== "undefined" && currentTab === "Settings") renderCurrentTab();
  } catch (e) {
    appSettings.pushEnabled = false; saveCfg();
    showToast("Не удалось включить push: " + String((e && e.message) || e));
    if (typeof currentTab !== "undefined" && currentTab === "Settings") renderCurrentTab();
  }
}
async function disablePushNotifications() {
  var base = pushBaseUrl();
  try {
    if ("serviceWorker" in navigator) {
      var reg = await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (base) { try { await fetch(base + "/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: getPushClientId(), endpoint: sub.endpoint }) }); } catch (e) {} }
        await sub.unsubscribe().catch(function() {});
      }
    }
  } catch (e) {}
  appSettings.pushEnabled = false; saveCfg();
  pushSetSyncedSig("");
  if (typeof showToast === "function") showToast("Push-уведомления отключены");
  if (typeof currentTab !== "undefined" && currentTab === "Settings") renderCurrentTab();
}
function checkDueReminders() {
  if (!appData) return;
  var now = Date.now(), changed = false;
  function checkRemList(list, kind) {
    (list || []).forEach(function(t) {
      if (!t || !t.Напоминание || t.НапоминаниеОтправлено) return;
      if (!reminderTargetActive(t, kind)) return;
      if (pendingReminderTarget && pendingReminderTarget.kind === kind && pendingReminderTarget.id === String(t.Идентификатор || "")) return;
      var d = parseRuDate(t.Напоминание);
      if (d && d.getTime() <= now) {
        fireTaskReminder(t, kind);
        t.НапоминаниеОтправлено = true;
        if (typeof queueSheetUpsert === "function") queueSheetUpsert(kind, t);
        changed = true;
      }
    });
  }
  checkRemList(appData.All, "All");
  checkRemList(appData.Buy, "Buy");
  if (changed) {
    saveSt(); updateReminderBadge();
    if (typeof currentTab !== "undefined" && (currentTab === "All" || currentTab === "Buy") && typeof renderQuickBar === "function") renderQuickBar();
  }
}
