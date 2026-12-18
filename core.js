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

var EMPTY = { All: [], Notes: [], Vacations: [], Expenses: [] };
var appData = JSON.parse(localStorage.getItem("md_data") || "null") || JSON.parse(JSON.stringify(EMPTY));
["All", "Notes", "Vacations", "Expenses"].forEach(function(k) { if (!Array.isArray(appData[k])) appData[k] = []; });

var OLD_TOKEN_DEFAULT = "/oauth2/token", OLD_API_DEFAULT = "/hs/api/";
var TASK_DEFAULT = {
  elUse: true, elHost: "lismak.1cmycloud.com", elClientId: "AZkh65OJtOTcP1-lhG51EqDRKGd8mo8WeIwVvQkrmcQ=", elClientSecret: "0KsqKL4b83VcX-ic2NzhatWDr4cYrUKH8Y87H08olFE=",
  elTokenPath: "/applications/mybusiness/sys/token",
  elSendUrl: "applications/mybusiness/api/v1/put",
  elRecvUrl: "applications/mybusiness/api/v1/get"
};
var EXP_DEFAULT = {
  use: true, host: "lismakexpenses.1cmycloud.com", clientId: "kCu2YQ2rz66uNw-V_XgMYkaH9m6hoBRDRDFTWMX91wQ=", clientSecret: "Hs2be-TEAbqy-NOrH4oqnRd8I-eYmjg9Uh35S1wi2z0=",
  tokenPath: "/applications/myexpenses/sys/token",
  sendUrl: "applications/myexpenses/api/v1/put",
  recvUrl: "applications/myexpenses/api/v1/get"
};
var storedCfg = {};
try { storedCfg = JSON.parse(localStorage.getItem("md_cfg") || "{}") || {}; } catch (e) { storedCfg = {}; }
(function migrateStoredCfg() {
  function isOldDef(v) { return !v || v === OLD_TOKEN_DEFAULT || v === OLD_API_DEFAULT; }
  function migrateAlias(canon, legacy) {
    var cv = storedCfg[canon], lv = storedCfg[legacy];
    if (lv && isOldDef(cv)) storedCfg[canon] = lv;
    delete storedCfg[legacy];
  }
  migrateAlias("elHost", "host");
  migrateAlias("elClientId", "clientId");
  migrateAlias("elClientSecret", "clientSecret");
  migrateAlias("elTokenPath", "tokenPath");
  migrateAlias("elSendUrl", "sendUrl");
  migrateAlias("elRecvUrl", "recvUrl");
  if (!String(storedCfg.elHost || "").trim()) storedCfg.elHost = TASK_DEFAULT.elHost;
  if (!String(storedCfg.elClientId || "").trim()) storedCfg.elClientId = TASK_DEFAULT.elClientId;
  if (!String(storedCfg.elClientSecret || "").trim()) storedCfg.elClientSecret = TASK_DEFAULT.elClientSecret;
  if (!storedCfg.elTokenPath || storedCfg.elTokenPath === OLD_TOKEN_DEFAULT) storedCfg.elTokenPath = TASK_DEFAULT.elTokenPath;
  if (!storedCfg.elSendUrl || storedCfg.elSendUrl === OLD_API_DEFAULT) storedCfg.elSendUrl = TASK_DEFAULT.elSendUrl;
  if (!storedCfg.elRecvUrl || storedCfg.elRecvUrl === OLD_API_DEFAULT) storedCfg.elRecvUrl = TASK_DEFAULT.elRecvUrl;
  var se = (storedCfg.exp && typeof storedCfg.exp === "object") ? storedCfg.exp : {};
  var e = Object.assign({}, EXP_DEFAULT, se);
  var wasOldDefault = !se.host && (!se.tokenPath || se.tokenPath === OLD_TOKEN_DEFAULT) && (!se.sendUrl || se.sendUrl === OLD_API_DEFAULT) && (!se.recvUrl || se.recvUrl === OLD_API_DEFAULT);
  if (wasOldDefault && se.use === false) e.use = EXP_DEFAULT.use;
  if (!String(e.host || "").trim()) e.host = EXP_DEFAULT.host;
  if (!String(e.clientId || "").trim()) e.clientId = EXP_DEFAULT.clientId;
  if (!String(e.clientSecret || "").trim()) e.clientSecret = EXP_DEFAULT.clientSecret;
  if (!e.tokenPath || e.tokenPath === OLD_TOKEN_DEFAULT) e.tokenPath = EXP_DEFAULT.tokenPath;
  if (!e.sendUrl || e.sendUrl === OLD_API_DEFAULT) e.sendUrl = EXP_DEFAULT.sendUrl;
  if (!e.recvUrl || e.recvUrl === OLD_API_DEFAULT) e.recvUrl = EXP_DEFAULT.recvUrl;
  storedCfg.exp = e;
})();
var appSettings = Object.assign({
  tz: 3, defEmp: "", faceIdEnabled: false, faceIdCredId: "",
  pinHash: "", pinSalt: "", pinCredId: "", proxyUrl: ""
}, TASK_DEFAULT, storedCfg);
if (appSettings.dataMode) { delete appSettings.dataMode; }

var themeMode = localStorage.getItem("md_theme_mode") || "auto";
var currentTab = "All", searchQuery = "", quickFilter = [];
var selectedSet = new Set(), collapsedGroups = new Set();
var modalCtx = { sh: null, idx: -1, isNew: false }, cardDirty = false;
var APP_VER = "20261218w";
var onlineMode = false, syncBusy = false, expOnlineMode = false, expSyncBusy = false;

var ENUMS = {
  ПриоритетыДела: ["Высокий", "Средний", "Низкий"],
  СтатусыДела: ["Не начато", "В работе", "Выполнено", "Отменено"],
  СтатусыОтпуска: ["Черновик", "На согласовании", "Утвержден", "Отменен"]
};
var PRIO_RU_TO_1C = { "Высокий": "Высокий", "Средний": "Средний", "Низкий": "Низкий" };
var STAT_RU_TO_1C = { "Не начато": "НеНачато", "В работе": "ВРаботе", "Выполнено": "Выполнено", "Отменено": "Отменено" };
var STAT_1C_TO_RU = { "НеНачато": "Не начато", "ВРаботе": "В работе", "Выполнено": "Выполнено", "Отменено": "Отменено" };
var VAC_RU_TO_1C = { "Черновик": "Черновик", "На согласовании": "НаСогласовании", "Утвержден": "Утвержден", "Отменен": "Отменен" };
var VAC_1C_TO_RU = { "Черновик": "Черновик", "НаСогласовании": "На согласовании", "Утвержден": "Утвержден", "Отменен": "Отменен" };

var FIELDS_MAP = {
  All: ["ТекстДела", "ДатаВыполнения", "Категория", "Исполнитель", "Приоритет", "СтатусДела"],
  Notes: ["ТекстЗаписи", "Период"],
  Vacations: ["Сотрудник", "ДатаНачала", "ДатаОкончания", "КоличествоДней", "Статус", "Комментарий"],
  Expenses: ["Содержание", "Дата", "Сумма", "Номер", "ВидРасхода"]
};
var OPS = [
  { id: "contains", name: "Содержит" }, { id: "not_contains", name: "Не содержит" },
  { id: "eq", name: "Равно (=)" }, { id: "neq", name: "Не равно (≠)" },
  { id: "gt", name: "Больше (>)" }, { id: "lt", name: "Меньше (<)" }
];
var DEFAULT_FILTERS = {
  All: { type: "group", op: "AND", children: [
    { type: "rule", field: "СтатусДела", op: "neq", val: "Выполнено" },
    { type: "rule", field: "СтатусДела", op: "neq", val: "Отменено" }
  ]},
  Notes: { type: "group", op: "AND", children: [] },
  Vacations: { type: "group", op: "AND", children: [] },
  Expenses: { type: "group", op: "AND", children: [] }
};
var DEFAULT_SORTS = {
  All: [{ field: "ДатаВыполнения", dir: "asc" }, { field: "Приоритет", dir: "asc" }],
  Notes: [{ field: "Период", dir: "desc" }],
  Vacations: [{ field: "ДатаНачала", dir: "asc" }],
  Expenses: [{ field: "Дата", dir: "desc" }]
};
var filterTree = JSON.parse(localStorage.getItem("md_flt") || "null") || JSON.parse(JSON.stringify(DEFAULT_FILTERS));
var sortRules = JSON.parse(localStorage.getItem("md_srt") || "null") || JSON.parse(JSON.stringify(DEFAULT_SORTS));
["All", "Notes", "Vacations", "Expenses"].forEach(function(k) {
  if (!filterTree[k]) filterTree[k] = JSON.parse(JSON.stringify(DEFAULT_FILTERS[k]));
  if (!sortRules[k]) sortRules[k] = JSON.parse(JSON.stringify(DEFAULT_SORTS[k]));
});
var MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
var DAYS_RU = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

function saveSt() {
  localStorage.setItem("md_data", JSON.stringify(appData));
  localStorage.setItem("md_upd", fmtRuDT(getTZNow()));
  localStorage.setItem("md_upd_ts", String(Date.now()));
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
  var d = new Date(), utc = d.getTime() + d.getTimezoneOffset() * 60000;
  var tz = appSettings.tz;
  if (tz === undefined || tz === null || tz === "") tz = 3;
  return new Date(utc + Number(tz) * 3600000);
}
function resolveEffectiveTheme() {
  if (themeMode === "light" || themeMode === "dark") return themeMode;
  var h = getTZNow().getHours();
  return (h >= 7 && h < 20) ? "light" : "dark";
}
function applyThemeDynamic(showMsg) {
  var eff = resolveEffectiveTheme();
  document.documentElement.setAttribute("data-theme", eff);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", eff === "light" ? "#ffffff" : "#000000");
  if (showMsg) showToast("Тема: " + (themeMode === "auto" ? "Авто (" + (eff === "light" ? "светлая" : "тёмная") + ")" : (eff === "light" ? "Светлая" : "Тёмная")));
}
function setThemeMode(m) {
  themeMode = m; localStorage.setItem("md_theme_mode", m);
  applyThemeDynamic(true);
  if (currentTab === "Settings") renderCurrentTab();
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
function toIso1C(s) {
  var d = parseRuDate(s); if (!d) return "0001-01-01T00:00:00";
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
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
var LOCK = { input: "", setupStage: 0, firstPin: "", busy: false, unlockTimer: null };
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
}
function updateLockUI() {
  var sub = document.getElementById("lockSubText"), dots = document.getElementById("pinDots"), face = document.getElementById("btnFace");
  if (!sub || !dots) return;
  if (face) face.style.display = "inline-flex";
  var has = hasPin();
  if (!has) sub.textContent = LOCK.setupStage === 2 ? "Повторите код-пароль из 4 цифр" : "Придумайте код-пароль из 4 цифр для входа";
  else sub.textContent = hasFace() ? "Подтвердите вход с Face ID или введите код-пароль" : "Введите код-пароль из 4 цифр";
  var n = LOCK.input.length;
  dots.querySelectorAll("i").forEach(function(d, i) { d.classList.toggle("on", i < n); });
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
  var availW = Math.max(80, box.clientWidth - padL - padR);
  var availH = Math.max(80, box.clientHeight - padT - padB);
  var natW = Math.max(1, fit.scrollWidth || fit.offsetWidth || 1);
  var natH = Math.max(1, fit.scrollHeight || fit.offsetHeight || 1);
  var scale = Math.min(1, availW / natW, availH / natH);
  if (scale < 0.999) fit.style.transform = "scale(" + scale.toFixed(4) + ")";
}
function initLockScreen() {
  var aeLock = document.activeElement;
  if (aeLock && aeLock.blur && aeLock !== document.body) { try { aeLock.blur(); } catch (e) {} }
  LOCK.input = ""; LOCK.firstPin = ""; LOCK.busy = false; LOCK.setupStage = hasPin() ? 0 : 1;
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
  if (hasFace()) setTimeout(function() { if (ov && ov.classList.contains("show")) verifyFaceID(); }, 1350);
}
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
function startListEnter(ma) {
  if (!ma) return;
  try { window.scrollTo(0, 0); } catch (e) {}
  ma.classList.remove("list-shown");
  ma.classList.add("list-enter");
  var aw = ma.querySelector(".app-wrap"), done = false;
  function finish() {
    if (done) return; done = true;
    ma.classList.remove("list-enter"); ma.classList.add("list-shown");
  }
  if (aw) aw.addEventListener("animationend", finish, { once: true });
  setTimeout(finish, 780);
}
function unlockWithAnim(method) {
  LOCK.busy = true;
  lastStaleLockAt = Date.now();
  var box = document.getElementById("lockBox"), chk = document.getElementById("lockCheck"), sub = document.getElementById("lockSubText");
  if (box) box.classList.add("unlocked");
  if (chk) { chk.classList.remove("show"); void chk.offsetWidth; chk.classList.add("show"); }
  if (sub) sub.textContent = "Вход выполнен";
  setLockMsg("");
  if (navigator.vibrate) navigator.vibrate(15);
  clearTimeout(LOCK.unlockTimer);
  LOCK.unlockTimer = setTimeout(function() {
    var ov = document.getElementById("lockOverlay"), ma = document.getElementById("mainApp");
    if (ov) ov.classList.add("hide-out");
    if (ma) startListEnter(ma);
    setTimeout(function() {
      if (ov) ov.classList.remove("show", "hide-out");
      document.documentElement.classList.remove("lock-open");
      if (box) box.classList.remove("unlocked");
      if (chk) chk.classList.remove("show");
      LOCK.busy = false;
    }, 380);
  }, 640);
}
function unlockApp() {
  var ov = document.getElementById("lockOverlay"), ma = document.getElementById("mainApp");
  lastStaleLockAt = Date.now();
  if (ov) ov.classList.remove("show", "hide-out");
  document.documentElement.classList.remove("lock-open");
  startListEnter(ma);
  LOCK.busy = false;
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
  if (LOCK.busy) return;
  var sub = document.getElementById("lockSubText"), btn = document.getElementById("btnFace");
  if (!window.PublicKeyCredential || !navigator.credentials || !hasFace()) {
    if (sub) sub.textContent = hasPin() ? "Face ID недоступен. Введите код-пароль" : "Face ID недоступен. Придумайте код-пароль";
    setLockMsg("Используйте код-пароль из 4 цифр", true);
    var pa = document.getElementById("pinArea"); if (pa) { pa.classList.remove("pin-attn"); void pa.offsetWidth; pa.classList.add("pin-attn"); }
    return;
  }
  LOCK.busy = true;
  if (sub) sub.textContent = "Сканирование Face ID...";
  if (btn) btn.classList.add("scanning");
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
    LOCK.busy = false;
    unlockWithAnim("face");
  } catch (e) {
    if (btn) btn.classList.remove("scanning");
    LOCK.busy = false;
    if (sub) sub.textContent = hasPin() ? "Face ID не пройден. Введите код-пароль ниже" : "Face ID не пройден. Придумайте код-пароль";
    setLockMsg("Face ID не распознан — используйте код-пароль", true);
    var pa2 = document.getElementById("pinArea"); if (pa2) { pa2.classList.remove("pin-attn"); void pa2.offsetWidth; pa2.classList.add("pin-attn"); }
  }
}
document.addEventListener("click", function(e) {
  if (!e.target.closest(".csel")) document.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); });
  if (!e.target.closest("#pagePicker") && !e.target.closest("#dockMenuBtn")) closePageChooser();
});
function buildSelect(id, items, curVal, onChg, styleStr) {
  var list = (items || []).map(function(x) { return typeof x === "object" ? x : { v: String(x), l: String(x) }; });
  if (curVal && !list.some(function(x) { return String(x.v) === String(curVal); })) list.unshift({ v: String(curVal), l: String(curVal) });
  if (!list.length) list = [{ v: "", l: "— Пусто —" }];
  var cur = list.find(function(x) { return String(x.v) === String(curVal); }) || list[0];
  var idAttr = id ? ' id="' + id + '"' : '';
  var chAttr = onChg ? ' data-chg="' + esc(onChg) + '"' : '';
  var stAttr = styleStr ? ' style="' + styleStr + '"' : '';
  var optsHtml = list.map(function(o) {
    var isS = String(o.v) === String(cur.v);
    return '<div class="csel-opt' + (isS ? ' sel' : '') + '" data-v="' + esc(o.v) + '" onclick="pickCSel(this,event)"><span>' + esc(o.l) + '</span>' + (isS ? '<span class="csel-chk">✓</span>' : '') + '</div>';
  }).join("");
  return '<div class="csel"' + stAttr + '><input type="hidden"' + idAttr + ' value="' + esc(cur.v) + '"' + chAttr + ' /><button type="button" class="csel-btn" onclick="toggleCSel(this,event)"><span class="csel-val">' + esc(cur.l) + '</span><svg class="csel-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button><div class="csel-list">' + optsHtml + '</div></div>';
}
function toggleCSel(btn, ev) {
  ev.stopPropagation();
  var box = btn.closest(".csel"), wasOpen = box.classList.contains("open");
  document.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); });
  if (!wasOpen) {
    var rect = btn.getBoundingClientRect();
    var body = btn.closest(".modal-body");
    var host = body || btn.closest(".modal");
    var hostRect = host ? host.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    var below = Math.max(60, Math.min(window.innerHeight, hostRect.bottom) - rect.bottom - 8);
    var above = Math.max(60, rect.top - Math.max(0, hostRect.top) - 8);
    var useUp = below < 235 && above > below;
    var list = box.querySelector(".csel-list");
    if (list) list.style.maxHeight = Math.max(72, Math.min(218, useUp ? above : below)) + "px";
    if (useUp) box.classList.add("drop-up"); else box.classList.remove("drop-up");
    box.classList.add("open");
  }
}
function pickCSel(opt, ev) {
  ev.stopPropagation();
  var box = opt.closest(".csel"), inp = box.querySelector("input[type=hidden]"), val = opt.getAttribute("data-v");
  inp.value = val;
  box.querySelector(".csel-val").textContent = opt.querySelector("span").textContent;
  box.querySelectorAll(".csel-opt").forEach(function(o) { o.classList.remove("sel"); var c = o.querySelector(".csel-chk"); if (c) c.remove(); });
  opt.classList.add("sel");
  opt.insertAdjacentHTML("beforeend", '<span class="csel-chk">✓</span>');
  box.classList.remove("open", "drop-up");
  var fn = inp.getAttribute("data-chg");
  if (fn) (new Function("value", fn))(val);
}
function getDicts() {
  var cats = new Set(["Общее"]), emps = new Set();
  if (appSettings.defEmp) emps.add(appSettings.defEmp);
  (appData.All || []).forEach(function(r) { if (r.Категория) cats.add(r.Категория); if (r.Исполнитель) emps.add(r.Исполнитель); });
  (appData.Vacations || []).forEach(function(r) { if (r.Сотрудник) emps.add(r.Сотрудник); });
  return { categories: Array.from(cats), employees: Array.from(emps) };
}
function isFileMode() { return false; }
var CONN_ICO_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H8a6 6 0 0 1-1.4-11.84"/><path d="M9.5 5.5A6 6 0 0 1 18 10h-.5a4.5 4.5 0 0 1 3.1 7.77"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
var CONN_ICO_REFRESH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><polyline points="4 3 4 8 9 8"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><polyline points="20 21 20 16 15 16"/></svg>';
var CONN_ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
var CONN_ICO_ERR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
var connState = { hold: false, holdTimer: null, mode: "" };
function currentConnDomain() { return currentTab === "Expenses" ? "expenses" : "tasks"; }
function isConnOnline(domain) { return domain === "expenses" ? expOnlineMode : onlineMode; }
function connBadgeSet(mode, p) {
  connState.mode = mode;
  var b = document.getElementById("connBadge"); if (!b) return;
  b.classList.remove("state-pull", "state-loading", "state-ok", "state-err", "state-offline", "ready", "syncing", "offline");
  b.style.removeProperty("--conn-deg");
  if (mode === "hidden") {
    b.style.display = "none"; b.innerHTML = CONN_ICO_OFF;
    b.title = "Синхронизация"; b.setAttribute("aria-label", "Синхронизация");
    return;
  }
  b.style.display = "inline-flex";
  if (mode === "pull") {
    var ready = !!(p && p.ready);
    b.classList.add("state-pull"); if (ready) b.classList.add("ready");
    b.innerHTML = CONN_ICO_REFRESH;
    b.style.setProperty("--conn-deg", Math.round((p && p.deg) || 0) + "deg");
    b.title = ready ? "Отпустите для обновления" : "Потяните для обновления";
    b.setAttribute("aria-label", ready ? "Отпустите для обновления" : "Потяните для обновления");
  } else if (mode === "loading") {
    b.classList.add("state-loading"); b.innerHTML = CONN_ICO_REFRESH;
    b.title = "Обновление…"; b.setAttribute("aria-label", "Обновление…");
  } else if (mode === "ok") {
    b.classList.add("state-ok"); b.innerHTML = CONN_ICO_OK;
    b.title = "Обновлено"; b.setAttribute("aria-label", "Обновлено");
  } else if (mode === "err") {
    b.classList.add("state-err"); b.innerHTML = CONN_ICO_ERR;
    b.title = "Не удалось обновить"; b.setAttribute("aria-label", "Не удалось обновить");
  } else {
    b.classList.add("state-offline", "offline"); b.innerHTML = CONN_ICO_OFF;
    var tt = (typeof navigator !== "undefined" && !navigator.onLine) ? "Нет сети" : "Офлайн-режим";
    b.title = tt; b.setAttribute("aria-label", tt);
  }
}
function refreshConnBadge(force) {
  if (connState.hold && !force) return;
  var dom = currentConnDomain();
  if (dom === "expenses" ? expSyncBusy : syncBusy) { connBadgeSet("loading"); return; }
  if (isConnOnline(dom)) connBadgeSet("hidden"); else connBadgeSet("offline");
}
function updateConnBadge(isOn, text) {
  onlineMode = !!isOn;
  refreshConnBadge();
}
function buildElUrl(path, cfg) {
  cfg = cfg || appSettings;
  var h = String((cfg === appSettings ? cfg.elHost : cfg.host) || cfg.elHost || cfg.host || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return "https://" + h + "/" + String(path || "").replace(/^\/+/, "");
}
function elUseOn(kind) { return kind === "Expenses" ? !!appSettings.exp.use : !!appSettings.elUse; }
function elCfgReady(kind) {
  var cfg = kind === "Expenses" ? appSettings.exp : appSettings;
  var host = cfg === appSettings ? (cfg.elHost || cfg.host) : (cfg.host || cfg.elHost);
  var cid = cfg === appSettings ? (cfg.elClientId || cfg.clientId) : (cfg.clientId || cfg.elClientId);
  return !!(elUseOn(kind) && host && cid);
}
function proxyBase() {
  var p = String(appSettings.proxyUrl || "").trim();
  if (!p) return "";
  if (!/^https?:\/\//i.test(p)) p = "https://" + p;
  return p;
}
function proxiedUrl(url) {
  var p = proxyBase();
  if (!p) return url;
  return p + (p.indexOf("?") >= 0 ? "&" : "?") + "url=" + encodeURIComponent(url);
}
function proxyRequestArgs(url, opts) {
  var p = proxyBase();
  if (!p) return { url: url, opts: opts || {} };
  var o = opts || {}, h = o.headers || {};
  var wrap = {
    __proxy: 1,
    method: o.method || "GET",
    auth: h.Authorization || h.authorization || "",
    contentType: h["Content-Type"] || h["content-type"] || "",
    body: (o.body !== undefined && o.body !== null) ? o.body : null
  };
  return {
    url: proxiedUrl(url) + "&_t=" + Date.now() + Math.floor(Math.random() * 1e6),
    opts: { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(wrap), cache: "no-store" }
  };
}
function isRetryableNetErr(e) {
  var m = String((e && e.message) || e || "");
  return /^таймаут/.test(m) || /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(m) || /^HTTP 50[234]/.test(m);
}
function sleep(ms) { return new Promise(function(res) { setTimeout(res, ms); }); }
async function httpError(resp, url) {
  var body = "";
  try { body = await resp.text(); } catch (e) {}
  var detail = "";
  try {
    var j = JSON.parse(body);
    if (j) {
      if (j.error && typeof j.error === "object") detail = (j.error.message || j.error.status || "") + (j.error["error-id"] ? " [" + j.error["error-id"] + "]" : "");
      else if (j.error_description) detail = j.error_description;
      else if (j.error_code) detail = j.error_code + (j.error_description ? ": " + j.error_description : "");
      else if (j.message) detail = String(j.message);
    }
  } catch (e) { detail = String(body || "").replace(/\s+/g, " ").trim().slice(0, 120); }
  if (detail.length > 140) detail = detail.slice(0, 140) + "…";
  var path = String(url || "").replace(/^https?:\/\/[^/]+/i, "");
  return new Error("HTTP " + resp.status + (detail ? " (" + detail + ")" : "") + (path ? " @ " + path : ""));
}
function elErrText(e) {
  var m = String((e && e.message) || e || "");
  var hm = /^HTTP (\d+)(?:\s*\(([\s\S]*?)\))?(?:\s*@\s*(.*))?$/.exec(m);
  if (hm) {
    var code = hm[1], detail = hm[2] || "", path = hm[3] || "";
    if (code === "401" || code === "403") return "ошибка доступа (HTTP " + code + ") — проверьте Client-Id и Secret" + (path ? " (" + path + ")" : "");
    return "ошибка сервера 1С:Элемент (HTTP " + code + ")" + (path ? " " + path : "") + (detail ? " — " + detail : "");
  }
  if (/Failed to fetch|NetworkError|Load failed|fetch failed/i.test(m)) return String(appSettings.proxyUrl || "").trim() ? "запрос не дошёл до прокси-сервера — проверьте его URL и доступность" : "запрос заблокирован браузером (CORS) — укажите прокси-сервер в настройках";
  if (/^таймаут/.test(m) && !String(appSettings.proxyUrl || "").trim()) return m + " (прокси-сервер не указан)";
  return m || "нет связи";
}
async function testProxyConnection() {
  var p = String(appSettings.proxyUrl || "").trim();
  if (!p) { showToast("Сначала укажите URL прокси-сервера"); return; }
  if (!/^https?:\/\//i.test(p)) p = "https://" + p;
  var ctrl = new AbortController(), id = setTimeout(function() { ctrl.abort(); }, 10000);
  try {
    var r = await fetch(p, { method: "GET", cache: "no-store", signal: ctrl.signal });
    var t = await r.text();
    if (r.status === 400 && t.indexOf("Missing url") >= 0) showToast("Прокси доступен");
    else showToast("Прокси ответил HTTP " + r.status + " — проверьте URL");
  } catch (e) {
    showToast("Прокси недоступен: " + ((e && e.name === "AbortError") ? "таймаут" : ((e && e.message) || "ошибка сети")));
  } finally { clearTimeout(id); }
}
async function fetchWithTimeout(url, opts, ms) {
  ms = ms || 6000;
  var ctrl = new AbortController(), timedOut = false, id = setTimeout(function() { timedOut = true; ctrl.abort(); }, ms);
  var pa = proxyRequestArgs(url, opts);
  try { return await fetch(pa.url, Object.assign({}, pa.opts, { signal: ctrl.signal })); }
  catch (e) {
    if (timedOut || (e && (e.name === "AbortError" || /aborted/i.test(String(e.message || ""))))) {
      throw new Error("таймаут " + Math.round(ms / 1000) + " с: " + url.replace(/^https?:\/\//i, ""));
    }
    throw e;
  } finally { clearTimeout(id); }
}
var elTokenCache = { tasks: null, expenses: null }, elTokenPending = { tasks: null, expenses: null };
function tokenExpiry(json) {
  var now = Date.now(), exp = now + 10 * 60 * 1000;
  if (json && json.expires_in) { var s = Number(json.expires_in); if (isFinite(s) && s > 0) exp = now + Math.max(10, s - 30) * 1000; }
  var jwt = json && json.id_token;
  if (jwt && String(jwt).split(".").length >= 2) {
    try {
      var b = String(jwt).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      while (b.length % 4) b += "=";
      var p = JSON.parse(decodeURIComponent(escape(atob(b))));
      if (p && p.exp) exp = Math.min(exp, Number(p.exp) * 1000 - 30000);
    } catch (e) {}
  }
  return exp;
}
async function getElementToken(isExp) {
  var dom = isExp ? "expenses" : "tasks";
  var cfg = isExp ? appSettings.exp : appSettings;
  if (!elCfgReady(isExp ? "Expenses" : "All")) return "";
  var host = isExp ? (cfg.host || cfg.elHost) : (cfg.elHost || cfg.host);
  var cid = isExp ? (cfg.clientId || cfg.elClientId) : (cfg.elClientId || cfg.clientId);
  var secret = isExp ? (cfg.clientSecret || cfg.elClientSecret || "") : (cfg.elClientSecret || cfg.clientSecret || "");
  var tokenPath = isExp ? (cfg.tokenPath || "/oauth2/token") : (cfg.elTokenPath || cfg.tokenPath || "/oauth2/token");
  var url = buildElUrl(tokenPath, cfg);
  var cache = elTokenCache[dom];
  if (cache && cache.url === url && cache.cid === cid && cache.secret === secret && cache.exp > Date.now() + 5000) return cache.tok;
  var pend = elTokenPending[dom];
  if (pend && pend.url === url && pend.cid === cid && pend.secret === secret) return pend.p;
  var auth = btoa(unescape(encodeURIComponent(cid + ":" + secret)));
  var p = (async function() {
    var resp = null;
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        resp = await fetchWithTimeout(url, {
          method: "POST",
          headers: { "Authorization": "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" },
          body: "grant_type=client_credentials"
        }, 12000);
        break;
      } catch (e) {
        if (attempt === 2 || !isRetryableNetErr(e)) throw e;
        await sleep(600);
      }
    }
    if (!resp.ok) throw await httpError(resp, url);
    var json = await resp.json();
    var tok = json.id_token || json.access_token || "";
    if (!tok) throw new Error("1С:Элемент не вернул токен");
    elTokenCache[dom] = { url: url, cid: cid, secret: secret, tok: tok, exp: tokenExpiry(json) };
    return tok;
  })();
  elTokenPending[dom] = { url: url, cid: cid, secret: secret, p: p };
  try { return await p; } finally { if (elTokenPending[dom] && elTokenPending[dom].p === p) elTokenPending[dom] = null; }
}
async function postElement(endpoint, payload, isSend, isExp, timeoutMs) {
  var cfg = isExp ? appSettings.exp : appSettings;
  var tok = await getElementToken(!!isExp);
  if (!tok) throw new Error("Нет токена");
  var base = isSend ? (isExp ? (cfg.sendUrl || cfg.elSendUrl || "/hs/api/") : (cfg.elSendUrl || cfg.sendUrl || "/hs/api/")) : (isExp ? (cfg.recvUrl || cfg.elRecvUrl || "/hs/api/") : (cfg.elRecvUrl || cfg.recvUrl || "/hs/api/"));
  var url = buildElUrl(String(base || "").replace(/\/+$/, "") + endpoint, cfg);
  var opts = { method: "POST", headers: { "Authorization": "Bearer " + tok, "Content-Type": "application/json" } };
  if (payload !== undefined) opts.body = JSON.stringify(payload);
  var resp = await fetchWithTimeout(url, opts, timeoutMs || 120000);
  if (!resp.ok) throw await httpError(resp, url);
  var txt = await resp.text();
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) { return { text: txt }; }
}
function mapTaskFrom1C(r) {
  return { Идентификатор: r.Ид || genUUID(), Дата: fmtRuDT(parseRuDate(r.Дата)), Номер: r.Номер || "", Категория: r.КатегорияНаименование || "Общее", КатегорияИд: r.Категория || "", Исполнитель: r.ИсполнительНаименование || "", ИсполнительИд: r.Исполнитель || "", ТекстДела: r.ТекстДела || "", ДатаВыполнения: fmtRuDT(parseRuDate(r.ДатаВыполнения)), Приоритет: r.Приоритет || "Средний", СтатусДела: STAT_1C_TO_RU[r.СтатусДела] || r.СтатусДела || "Не начато", ДляВсех: !!r.ДляВсех, Выполнено: !!r.Выполнено };
}
function mapNoteFrom1C(r) {
  return { Идентификатор: r.Ид || genUUID(), Период: fmtRuDT(parseRuDate(r.Дата)), ПользовательИд: r.Пользователь || "", ПользовательНаименование: r.ПользовательНаименование || "", ТекстЗаписи: r.ТекстЗаписи || "", ПеренесеноВДело: !!r.ПеренесеноВДело, ДатаПереноса: r.ДатаПереноса ? fmtRuDT(parseRuDate(r.ДатаПереноса)) : "" };
}
function mapVacFrom1C(r) {
  return { Идентификатор: r.Ид || genUUID(), Дата: fmtRuDT(parseRuDate(r.Дата)), Номер: r.Номер || "", Сотрудник: r.ПользовательНаименование || "", СотрудникИд: r.Сотрудник || "", ДатаНачала: fmtRuDT(parseRuDate(r.ДатаНачала)), ДатаОкончания: fmtRuDT(parseRuDate(r.ДатаОкончания)), КоличествоДней: Number(r.КоличествоДней) || 0, Статус: VAC_1C_TO_RU[r.Статус] || r.Статус || "Черновик", Комментарий: r.Комментарий || "" };
}
function expNum(v) { if (typeof v === "number") return isFinite(v) ? v : 0; var s = String(v == null ? "" : v).replace(/[\s\u00a0]/g, "").replace(",", "."); var n = parseFloat(s); return isFinite(n) ? n : 0; }
function round2(n) { n = Number(n) || 0; return Math.round((n + Number.EPSILON) * 100) / 100; }
function parseMoney(v) { return expNum(v); }
function sumExpenseRows(rows) { var s = 0; (rows || []).forEach(function(r) { s += round2(expNum(r.СуммаРасхода)); }); return round2(s); }
function mapExpenseRowFrom1C(x) {
  x = x || {};
  return {
    ВидРасхода: x.ВидРасхода || "",
    ВидРасходаНаименование: x.ВидРасходаНаименование || "",
    СуммаРасхода: round2(expNum(x.СуммаРасхода !== undefined ? x.СуммаРасхода : x.Сумма)),
    ДатаПлановаяОплаты: fmtRuDT(parseRuDate(x.ДатаПлановаяОплаты)),
    ДатаФактическаяОплаты: fmtRuDT(parseRuDate(x.ДатаФактическаяОплаты)),
    Идентификатор: x.Идентификатор || genUUID(),
    Описание: x.Описание || ""
  };
}
function mapExpenseFrom1C(r) {
  r = r || {};
  var rows = (Array.isArray(r.Расходы) ? r.Расходы : []).map(mapExpenseRowFrom1C);
  var d = fmtRuDT(parseRuDate(r.Дата));
  rows.forEach(function(x) { if (!x.ДатаФактическаяОплаты) x.ДатаФактическаяОплаты = d; if (!x.ДатаПлановаяОплаты) x.ДатаПлановаяОплаты = d; });
  var total = (r.Сумма !== undefined && r.Сумма !== null && r.Сумма !== "") ? round2(expNum(r.Сумма)) : (r.СуммаРасхода !== undefined ? round2(expNum(r.СуммаРасхода)) : sumExpenseRows(rows));
  if (!total && rows.length) total = sumExpenseRows(rows);
  return { Идентификатор: r.Ид || r.Идентификатор || genUUID(), Дата: d, Номер: String(r.Номер || ""), Сумма: total, Содержание: r.Содержание || "", Изменен: r.Изменен || "", Обновлен: r.Обновлен || "", Расходы: rows };
}
function expenseTo1C(item, timeIso) {
  item = item || {};
  var total = round2(expNum(item.Сумма) || sumExpenseRows(item.Расходы));
  return {
    Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата), Номер: String(item.Номер || ""), Сумма: total, Содержание: item.Содержание || "",
    ВремяИзменения: timeIso || toIso1C(getTZNow()),
    Расходы: (item.Расходы || []).map(function(r) {
      return { ВидРасхода: r.ВидРасхода || "", ВидРасходаНаименование: r.ВидРасходаНаименование || "", СуммаРасхода: round2(expNum(r.СуммаРасхода)), ДатаПлановаяОплаты: toIso1C(r.ДатаПлановаяОплаты || item.Дата), ДатаФактическаяОплаты: toIso1C(r.ДатаФактическаяОплаты || item.Дата), Идентификатор: r.Идентификатор || genUUID(), Описание: r.Описание || "" };
    })
  };
}
function readQueue() { try { return JSON.parse(localStorage.getItem("md_queue") || "[]"); } catch (e) { return []; } }
function writeQueue(q) { localStorage.setItem("md_queue", JSON.stringify(q)); }
function queueElementPush(kind, item, isDelete) {
  var q = readQueue(), id = item && item.Идентификатор;
  if (id) q = q.filter(function(op) { return !(op.kind === kind && op.item && op.item.Идентификатор === id); });
  q.push({ kind: kind, item: JSON.parse(JSON.stringify(item)), isDelete: !!isDelete, t: Date.now() });
  writeQueue(q);
}
function sendItemToElement(kind, item, isDelete) {
  var nowIso = toIso1C(getTZNow());
  if (kind === "All") return postElement("businessmob", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Категория: item.КатегорияИд || "", КатегорияНаименование: item.Категория || "Общее", КатегорияОписание: "", Исполнитель: item.ИсполнительИд || "", ИсполнительНаименование: item.Исполнитель || "", ТекстДела: item.ТекстДела || "", ДатаВыполнения: toIso1C(item.ДатаВыполнения), Приоритет: PRIO_RU_TO_1C[item.Приоритет] || "Средний", ДляВсех: !!item.ДляВсех, Выполнено: item.СтатусДела === "Выполнено", СтатусДела: STAT_RU_TO_1C[item.СтатусДела] || "НеНачато", ВремяИзменения: nowIso }], true);
  if (kind === "Notes") return postElement(isDelete ? "deletenotesmob" : "notesmob", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Период) || nowIso, Пользователь: item.ПользовательИд || genUUID(), ПользовательНаименование: item.ПользовательНаименование || appSettings.defEmp || "", ТекстЗаписи: isDelete ? "" : (item.ТекстЗаписи || ""), ПеренесеноВДело: !!item.ПеренесеноВДело, ДатаПереноса: toIso1C(item.ДатаПереноса) || nowIso, Удален: !!isDelete, ВремяИзменения: nowIso }], true);
  if (kind === "Vacations") return postElement("vacationmob", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Сотрудник: item.СотрудникИд || "", ПользовательНаименование: item.Сотрудник || "", ДатаНачала: toIso1C(item.ДатаНачала), ДатаОкончания: toIso1C(item.ДатаОкончания), КоличествоДней: Number(item.КоличествоДней) || 0, Статус: VAC_RU_TO_1C[item.Статус] || "Черновик", Комментарий: item.Комментарий || "", ВремяИзменения: nowIso }], true);
  if (kind === "Expenses") return postElement("expensesmob", [expenseTo1C(item, nowIso)], true, true);
  return Promise.resolve();
}
async function flushElementQueue(domain) {
  if (!navigator.onLine) return;
  var q = readQueue(), i = 0;
  while (i < q.length) {
    var op = q[i], isExp = op.kind === "Expenses", dom = isExp ? "expenses" : "tasks";
    if (domain && domain !== dom) { i++; continue; }
    if (!elCfgReady(op.kind)) { i++; continue; }
    if (domain) {
      await sendItemToElement(op.kind, op.item, op.isDelete);
    } else {
      try { await sendItemToElement(op.kind, op.item, op.isDelete); } catch (e) { i++; continue; }
    }
    q.splice(i, 1); writeQueue(q);
  }
}
function pushItemToElement(kind, item, isDelete) {
  var isExp = kind === "Expenses";
  if (!elUseOn(kind)) return;
  var online = isExp ? expOnlineMode : onlineMode;
  if (!online || !navigator.onLine) { queueElementPush(kind, item, isDelete); return; }
  sendItemToElement(kind, item, isDelete)
    .then(function() {
      flushElementQueue(isExp ? "expenses" : "tasks").catch(function() {
        if (isExp) { expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote(); refreshConnBadge(); }
        else updateConnBadge(false, "Офлайн");
      });
    })
    .catch(function() {
      if (isExp) { expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote(); refreshConnBadge(); }
      else updateConnBadge(false, "Офлайн");
      queueElementPush(kind, item, isDelete);
    });
}
var MOB_SYNC = {
  Expenses: { isExp: true, dom: "expenses", meta: "expensesmeta", mob: "expensesmob", dataKey: "Expenses", map: function(r) { return mapExpenseFrom1C(r); }, stateKey: "md_sync_state_Expenses", lastKey: "md_sync_last_Expenses", pageSize: 6, groupTarget: 5, todayOnly: true },
  All: { isExp: false, dom: "tasks", meta: "businessmeta", mob: "businessmob", dataKey: "All", map: function(r) { return mapTaskFrom1C(r); }, stateKey: "md_sync_state_All", lastKey: "md_sync_last_All", pageSize: 8, groupTarget: 7 },
  Notes: { isExp: false, dom: "tasks", meta: "notesmeta", mob: "notesmob", dataKey: "Notes", map: function(r) { return mapNoteFrom1C(r); }, stateKey: "md_sync_state_Notes", lastKey: "md_sync_last_Notes", notesDelete: true, pageSize: 12, groupTarget: 10 },
  Vacations: { isExp: false, dom: "tasks", meta: "vacationmeta", mob: "vacationmob", dataKey: "Vacations", map: function(r) { return mapVacFrom1C(r); }, stateKey: "md_sync_state_Vacations", lastKey: "md_sync_last_Vacations", pageSize: 10, groupTarget: 8 }
};
var mobNetActive = 0, mobNetQueue = [], MOB_CONCURRENCY = 1;
function mobLimit(task) {
  return new Promise(function(resolve, reject) {
    function next() {
      while (mobNetActive < MOB_CONCURRENCY && mobNetQueue.length) {
        var job = mobNetQueue.shift();
        mobNetActive++;
        Promise.resolve().then(job.task).then(function(v) {
          mobNetActive--; job.resolve(v); next();
        }, function(e) {
          mobNetActive--; job.reject(e); next();
        });
      }
    }
    mobNetQueue.push({ task: task, resolve: resolve, reject: reject });
    next();
  });
}
function mobMetaBody(thresholdIso, onlyChanged, startIso, endIso, maxDates) {
  return {
    ДатаИзмененияС: thresholdIso || "2000-01-01T00:00:00",
    ТолькоИзмененные: !!onlyChanged,
    ДатаС: startIso || "2000-01-01T00:00:00",
    ДатаПо: endIso || "2100-12-31T23:59:59",
    МаксДат: Number(maxDates) || 0
  };
}
async function fetchMobMeta(kind, thresholdIso, onlyChanged, startIso, endIso, maxDates) {
  var cfg = MOB_SYNC[kind], lastErr = null, delays = [700, 1500, 3000];
  for (var attempt = 0; attempt < 4; attempt++) {
    try { return await mobLimit(function() { return postElement(cfg.meta, mobMetaBody(thresholdIso, onlyChanged, startIso, endIso, maxDates), false, cfg.isExp, 12000); }); }
    catch (e) {
      lastErr = e;
      if (attempt === 3 || !isRetryableNetErr(e)) throw e;
      await sleep(delays[attempt] || 3000);
    }
  }
  throw lastErr;
}
function parseMetaDateMs(v) {
  if (!v) return 0;
  var d = parseRuDate(v);
  return d ? d.getTime() : 0;
}
function metaDays(meta) {
  var arr = Array.isArray(meta && meta.Даты) ? meta.Даты : [], set = {}, out = [];
  arr.forEach(function(v) {
    var d = parseRuDate(v); if (!d) return;
    var k = d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    if (!set[k]) { set[k] = 1; out.push(k); }
  });
  out.sort();
  out.reverse();
  return out;
}
function dayKeyOf(v) {
  var d = parseRuDate(v); if (!d) return "";
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
async function collectMobDays(kind, startMs, endMs, thresholdIso, onlyChanged, dayCounts) {
  var meta = await fetchMobMeta(kind, thresholdIso, onlyChanged, toIso1C(fmtRuDT(new Date(startMs))), toIso1C(fmtRuDT(new Date(endMs))), 200);
  var cnt = Number(meta && meta.Количество) || 0;
  if (!cnt) return;
  var a = new Date(startMs), b = new Date(endMs);
  var sameDay = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (meta.Обрезано && !sameDay) {
    var mid = startMs + Math.floor((endMs - startMs) / 2000) * 1000;
    if (mid >= startMs && mid < endMs) {
      await Promise.all([
        collectMobDays(kind, startMs, mid, thresholdIso, onlyChanged, dayCounts),
        collectMobDays(kind, mid + 1000, endMs, thresholdIso, onlyChanged, dayCounts)
      ]);
      return;
    }
  }
  var arr = Array.isArray(meta && meta.Даты) ? meta.Даты : [];
  if (meta.Обрезано && sameDay) {
    var dk = dayKeyOf(startMs);
    if (dk) dayCounts[dk] = (dayCounts[dk] || 0) + cnt;
    return;
  }
  arr.forEach(function(v) {
    var k = dayKeyOf(v);
    if (k) dayCounts[k] = (dayCounts[k] || 0) + 1;
  });
}
function countsFromMetaDates(meta) {
  var counts = {}, arr = Array.isArray(meta && meta.Даты) ? meta.Даты : [];
  arr.forEach(function(v) {
    var k = dayKeyOf(v);
    if (k) counts[k] = (counts[k] || 0) + 1;
  });
  return counts;
}
async function discoverMobDays(kind, thresholdIso, onlyChanged) {
  var wide = await fetchMobMeta(kind, thresholdIso, onlyChanged, "2000-01-01T00:00:00", "2100-12-31T23:59:59", 200);
  var total = Number(wide && wide.Количество) || 0;
  if (!total) return { total: 0, counts: {} };
  var counts = countsFromMetaDates(wide);
  if (!wide.Обрезано && Object.keys(counts).length) return { total: total, counts: counts };
  var minMs = parseMetaDateMs(wide && wide.ДатаМин), maxMs = parseMetaDateMs(wide && wide.ДатаМакс), all = {};
  if (minMs && maxMs && maxMs >= minMs) await collectMobDays(kind, minMs, maxMs, thresholdIso, onlyChanged, all);
  if (!Object.keys(all).length) {
    var info = await fetchMobMeta(kind, thresholdIso, onlyChanged, "2000-01-01T00:00:00", "2100-12-31T23:59:59", 0);
    total = Number(info && info.Количество) || total;
    var mn = parseMetaDateMs(info && info.ДатаМин), mx = parseMetaDateMs(info && info.ДатаМакс);
    if (mn && mx && mx >= mn) await collectMobDays(kind, mn, mx, thresholdIso, onlyChanged, all);
  }
  return { total: total, counts: all };
}
function buildMobBatches(dayCounts, targetDocs) {
  var days = Object.keys(dayCounts).sort();
  var batches = [], cur = null;
  days.forEach(function(day) {
    var c = Math.max(1, Number(dayCounts[day]) || 1);
    if (!cur) { cur = { s: day, e: day, c: c }; return; }
    if (cur.c + c <= targetDocs) { cur.e = day; cur.c += c; }
    else { batches.push({ s: cur.s, e: cur.e }); cur = { s: day, e: day, c: c }; }
  });
  if (cur) batches.push({ s: cur.s, e: cur.e });
  batches.reverse();
  return batches;
}
function rerenderForKind(kind) {
  if (kind === "Expenses" && currentTab === "Expenses") renderCurrentTab();
  else if (kind === "All" && currentTab === "All") renderCurrentTab();
  else if (kind === "Notes" && currentTab === "Notes") renderCurrentTab();
  else if (kind === "Vacations" && currentTab === "Vacations") renderCurrentTab();
}
function mergeMobItems(kind, rawArr) {
  if (!Array.isArray(rawArr)) return;
  var cfg = MOB_SYNC[kind], key = cfg.dataKey;
  if (!Array.isArray(appData[key])) appData[key] = [];
  var idx = {};
  for (var i = 0; i < appData[key].length; i++) {
    var id0 = appData[key][i] && appData[key][i].Идентификатор;
    if (id0) idx[id0] = i;
  }
  rawArr.forEach(function(raw) {
    if (!raw) return;
    var rawId = raw.Ид || raw.Идентификатор;
    if (cfg.notesDelete && raw.Удален) {
      if (rawId && idx[rawId] !== undefined) appData[key][idx[rawId]].Удалена = true;
      return;
    }
    var item = cfg.map(raw);
    if (idx[item.Идентификатор] !== undefined) appData[key][idx[item.Идентификатор]] = item;
    else { idx[item.Идентификатор] = appData[key].length; appData[key].push(item); }
  });
  if (cfg.notesDelete) appData[key] = appData[key].filter(function(x) { return !x.Удалена; });
  saveSt();
  rerenderForKind(kind);
}
async function fetchMobDay(kind, startDay, endDay, onlyChanged, thresholdIso) {
  var cfg = MOB_SYNC[kind], offset = 0, limit = cfg.pageSize || 8;
  if (!endDay) endDay = startDay;
  while (offset < 5000) {
    var res = null, lastErr = null, dayDelays = [700, 1500];
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        res = await mobLimit(function() { return postElement(cfg.mob, {
          ДатаС: startDay + "T00:00:00",
          ДатаПо: endDay + "T23:59:59",
          ТолькоИзмененные: !!onlyChanged,
          СброситьОбновлен: true,
          ДатаИзмененияС: thresholdIso || "2000-01-01T00:00:00",
          Смещение: offset,
          Лимит: limit
        }, false, cfg.isExp, 12000); });
        break;
      } catch (e) {
        lastErr = e;
        if (attempt === 2 || !isRetryableNetErr(e)) throw e;
        await sleep(dayDelays[attempt] || 1500);
      }
    }
    var arr = Array.isArray(res) ? res : [];
    mergeMobItems(kind, arr);
    if (arr.length < limit) break;
    offset += limit;
  }
}
async function runMobPool(items, limit, worker) {
  var i = 0, errs = [];
  async function next() {
    while (i < items.length) {
      var idx = i++;
      try { await worker(items[idx]); }
      catch (e) { errs.push(e); }
    }
  }
  var jobs = [];
  for (var w = 0; w < Math.min(limit, items.length); w++) jobs.push(next());
  await Promise.all(jobs);
  return errs;
}
function getLastSyncIso(kind) { return localStorage.getItem(MOB_SYNC[kind].lastKey) || ""; }
function setLastSyncIso(kind, iso) { localStorage.setItem(MOB_SYNC[kind].lastKey, iso || toIso1C(fmtRuDT(getTZNow()))); }
function deltaThresholdIso(kind) {
  var last = getLastSyncIso(kind);
  if (!last) return "2000-01-01T00:00:00";
  var d = parseRuDate(last);
  if (!d) return "2000-01-01T00:00:00";
  return toIso1C(fmtRuDT(new Date(d.getTime() - 5 * 60 * 1000)));
}
function loadMobState(kind) {
  try { return JSON.parse(localStorage.getItem(MOB_SYNC[kind].stateKey) || "null") || {}; } catch (e) { return {}; }
}
function saveMobState(kind, st) {
  st = st || {}; st.v = 8;
  localStorage.setItem(MOB_SYNC[kind].stateKey, JSON.stringify(st));
}
async function syncMobKind(kind, progressFn) {
  var cfg = MOB_SYNC[kind];
  var startedIso = toIso1C(fmtRuDT(getTZNow()));
  var st = loadMobState(kind);
  if (st.v !== 8) st = {};
  if (!st.fullDone) {
    var fullThreshold = "2000-01-01T00:00:00";
    if (!Array.isArray(st.batches) || !st.batches.length) {
      if (cfg.todayOnly) {
        var td = getTZNow();
        var tk = td.getFullYear() + "-" + pad2(td.getMonth() + 1) + "-" + pad2(td.getDate());
        st = { fullDone: false, batches: [{ s: tk, e: tk }], total: 0, todayOnly: true };
        saveMobState(kind, st);
      } else {
      var disc = await discoverMobDays(kind, fullThreshold, false);
      var total = disc.total;
      if (!total) {
        saveMobState(kind, { fullDone: true });
        setLastSyncIso(kind, startedIso);
        return { ok: true, empty: true };
      }
      var batches = buildMobBatches(disc.counts, cfg.groupTarget || 6);
      if (!batches.length) {
        saveMobState(kind, { fullDone: true });
        setLastSyncIso(kind, startedIso);
        return { ok: true, empty: true };
      }
      st = { fullDone: false, batches: batches, total: total };
      saveMobState(kind, st);
      }
    }
    var batchTotal = st.batches.length, doneBatches = 0;
    var loadedBefore = (appData[cfg.dataKey] || []).length;
    var errs = await runMobPool(st.batches.slice(), 1, async function(b) {
      await fetchMobDay(kind, b.s, b.e, false, fullThreshold);
      st.batches = st.batches.filter(function(x) { return !(x.s === b.s && x.e === b.e); });
      doneBatches++;
      saveMobState(kind, st);
      if (progressFn) progressFn(doneBatches, batchTotal, loadedBefore);
    });
    if (errs.length || st.batches.length) {
      saveMobState(kind, st);
      return { ok: false, partial: true, left: st.batches.length, err: errs[0] };
    }
    saveMobState(kind, { fullDone: true });
    setLastSyncIso(kind, startedIso);
    return { ok: true };
  }
  var threshold = deltaThresholdIso(kind);
  if (cfg.todayOnly) {
    var td2 = getTZNow();
    var tk2 = td2.getFullYear() + "-" + pad2(td2.getMonth() + 1) + "-" + pad2(td2.getDate());
    await fetchMobDay(kind, tk2, tk2, true, threshold);
    setLastSyncIso(kind, startedIso);
    return { ok: true };
  }
  var dd = await discoverMobDays(kind, threshold, true);
  if (!dd.total) {
    setLastSyncIso(kind, startedIso);
    return { ok: true, empty: true };
  }
  var batches2 = buildMobBatches(dd.counts, cfg.groupTarget || 6);
  if (!batches2.length) {
    setLastSyncIso(kind, startedIso);
    return { ok: true, empty: true };
  }
  var deltaTotal = batches2.length, deltaDone = 0;
  var errs2 = await runMobPool(batches2, 1, async function(b) {
    await fetchMobDay(kind, b.s, b.e, true, threshold);
    deltaDone++;
    if (progressFn) progressFn(deltaDone, deltaTotal, (appData[cfg.dataKey] || []).length);
  });
  if (errs2.length) return { ok: false, partial: true, left: deltaTotal - deltaDone, err: errs2[0] };
  setLastSyncIso(kind, startedIso);
  return { ok: true };
}
var syncRetryTimers = { expenses: null, tasks: null }, syncRetryCounts = { expenses: 0, tasks: 0 };
function clearSyncRetry(kind) {
  if (syncRetryTimers[kind]) { clearTimeout(syncRetryTimers[kind]); syncRetryTimers[kind] = null; }
}
function scheduleSyncRetry(kind) {
  if (syncRetryTimers[kind]) return;
  var n = syncRetryCounts[kind] || 0;
  var delay = Math.min(30000, 2500 * Math.pow(2, n));
  syncRetryCounts[kind] = Math.min(5, n + 1);
  syncRetryTimers[kind] = setTimeout(function() {
    syncRetryTimers[kind] = null;
    if (document.hidden || !navigator.onLine) { scheduleSyncRetry(kind); return; }
    if (kind === "expenses") {
      var c = appSettings.exp;
      if (!c.use || !c.host || !c.clientId || expSyncBusy) { scheduleSyncRetry(kind); return; }
      syncExpensesFromElement(false);
    } else {
      if (!appSettings.elUse || !appSettings.elHost || !appSettings.elClientId || syncBusy) { scheduleSyncRetry(kind); return; }
      syncAllFromElement(false);
    }
  }, delay);
}
async function syncAllFromElement(manual) {
  if (typeof pendingSwipes !== "undefined" && pendingSwipes.length) return false;
  if (syncBusy) return false;
  if (!appSettings.elUse || !appSettings.elHost || !appSettings.elClientId || !navigator.onLine) {
    updateConnBadge(false, navigator.onLine ? "Офлайн" : "Нет сети");
    if (manual) showToast(!appSettings.elUse || !appSettings.elHost ? "Настройте обмен с 1С:Элемент" : "Нет сети — работаем с кэшем");
    return false;
  }
  if (manual) { clearSyncRetry("tasks"); syncRetryCounts.tasks = 0; }
  syncBusy = true; onlineMode = false; refreshConnBadge();
  try {
    await flushElementQueue("tasks");
    var results = [await syncMobKind("All"), await syncMobKind("Notes"), await syncMobKind("Vacations")];
    var failed = results.filter(function(r) { return !r || !r.ok; });
    saveSt(); localStorage.setItem("md_sync_ts", String(Date.now())); lastStaleLockAt = 0;
    onlineMode = failed.length === 0;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (currentTab !== "Settings") renderCurrentTab();
    if (failed.length) {
      var fe = failed[0];
      if (manual) showToast("Синхронизировано частично" + (fe.partial ? " — осталось дней: " + fe.left : "") + (fe.err ? " (" + elErrText(fe.err) + ")" : ""));
      scheduleSyncRetry("tasks");
      return false;
    }
    clearSyncRetry("tasks"); syncRetryCounts.tasks = 0;
    if (manual) showToast("Синхронизировано с 1С:Элемент");
    return true;
  } catch (e) {
    onlineMode = false;
    if (typeof updateTaskStatusNote === "function") updateTaskStatusNote();
    if (manual) showToast("Нет связи с 1С:Элемент — " + elErrText(e) + ". Данные сохранены в кэше");
    scheduleSyncRetry("tasks");
    return false;
  } finally { syncBusy = false; refreshConnBadge(true); }
}
async function syncExpensesFromElement(manual) {
  if (typeof pendingSwipes !== "undefined" && pendingSwipes.length) return false;
  if (expSyncBusy) return false;
  var cfg = appSettings.exp;
  if (!cfg.use || !cfg.host || !cfg.clientId || !navigator.onLine) {
    expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote(); refreshConnBadge();
    if (manual) showToast(!cfg.use || !cfg.host ? "Настройте обмен расходами с 1С:Элемент" : "Нет сети — работаем с кэшем");
    return false;
  }
  if (manual) { clearSyncRetry("expenses"); syncRetryCounts.expenses = 0; }
  expSyncBusy = true; expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote("Синхронизация…"); refreshConnBadge();
  try {
    await flushElementQueue("expenses");
    var res = await syncMobKind("Expenses", function(done, total) {
      if (typeof updateExpStatusNote === "function") updateExpStatusNote("Загрузка расходов… " + done + " / " + total + " порций");
    });
    saveSt(); localStorage.setItem("md_sync_ts", String(Date.now())); lastStaleLockAt = 0;
    expOnlineMode = !!(res && res.ok);
    if (typeof updateExpStatusNote === "function") updateExpStatusNote();
    if (currentTab === "Expenses") renderCurrentTab();
    if (!res || !res.ok) {
      if (manual) showToast("Расходы загружены частично — осталось порций: " + (res && res.left || 0) + (res && res.err ? " (" + elErrText(res.err) + ")" : "") + " [v " + APP_VER + "]");
      scheduleSyncRetry("expenses");
      return false;
    }
    clearSyncRetry("expenses"); syncRetryCounts.expenses = 0;
    if (manual) showToast("Расходы синхронизированы с 1С:Элемент [v " + APP_VER + "]");
    return true;
  } catch (e) {
    expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote();
    if (manual) showToast("Нет связи с 1С:Элемент (расходы) [v " + APP_VER + "] — " + elErrText(e) + ". Данные сохранены в кэше");
    scheduleSyncRetry("expenses");
    return false;
  } finally { expSyncBusy = false; refreshConnBadge(true); }
}

var syncTimer = null;
function startSyncLoop() {
  window.addEventListener("online", function() {
    if (appSettings.elUse) syncAllFromElement(false); else updateConnBadge(false, "Офлайн");
    if (appSettings.exp.use) syncExpensesFromElement(false);
  });
  window.addEventListener("offline", function() {
    updateConnBadge(false, "Нет сети");
    expOnlineMode = false; if (typeof updateExpStatusNote === "function") updateExpStatusNote(); refreshConnBadge();
  });
  document.addEventListener("visibilitychange", function() {
    document.body.classList.toggle("app-hidden", !!document.hidden);
    if (!document.hidden) {
      enforceStaleLock();
      if (appSettings.elUse && navigator.onLine && !syncBusy) syncAllFromElement(false);
      if (appSettings.exp.use && appSettings.exp.host && appSettings.exp.clientId && navigator.onLine && !expSyncBusy) syncExpensesFromElement(false);
    }
  });
  document.body.classList.toggle("app-hidden", !!document.hidden);
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(function() {
    if (document.hidden) return;
    enforceStaleLock();
    if (appSettings.elUse && appSettings.elHost && appSettings.elClientId && navigator.onLine && !syncBusy) syncAllFromElement(false);
    if (appSettings.exp.use && appSettings.exp.host && appSettings.exp.clientId && navigator.onLine && !expSyncBusy) syncExpensesFromElement(false);
  }, 60000);
}
