(function setupIcon() {
  window.buildAppIconDataURL = function(size) {
    var c = document.createElement("canvas"); c.width = size; c.height = size;
    var ctx = c.getContext("2d");
    var g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, "#0A84FF"); g.addColorStop(0.52, "#4F46E5"); g.addColorStop(1, "#7C3AED");
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
    var rg = ctx.createRadialGradient(size * 0.24, size * 0.12, 0, size * 0.24, size * 0.12, size * 0.95);
    rg.addColorStop(0, "rgba(255,255,255,0.30)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg; ctx.fillRect(0, 0, size, size);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.16)"; ctx.lineWidth = size * 0.135;
    ctx.beginPath(); ctx.moveTo(size * 0.255, size * 0.535); ctx.lineTo(size * 0.43, size * 0.705); ctx.lineTo(size * 0.755, size * 0.34); ctx.stroke();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = size * 0.125;
    ctx.beginPath(); ctx.moveTo(size * 0.255, size * 0.52); ctx.lineTo(size * 0.43, size * 0.69); ctx.lineTo(size * 0.755, size * 0.325); ctx.stroke();
    ctx.fillStyle = "#FFD60A"; ctx.beginPath(); ctx.arc(size * 0.765, size * 0.215, size * 0.047, 0, Math.PI * 2); ctx.fill();
    return c.toDataURL("image/png");
  };
})();

var EMPTY = { All: [], Notes: [], Vacations: [] };
var appData = JSON.parse(localStorage.getItem("md_data") || "null") || JSON.parse(JSON.stringify(EMPTY));
var lastFileName = localStorage.getItem("md_fn") || "МоиДела.xlsx";

var appSettings = Object.assign({
  tz: 3, defEmp: "", faceIdEnabled: false, faceIdCredId: "",
  pinHash: "", pinSalt: "", pinCredId: "",
  dataMode: "auto",
  elUse: false, elHost: "", elClientId: "", elClientSecret: "",
  elTokenPath: "/oauth2/token", elSendUrl: "/hs/api/", elRecvUrl: "/hs/api/"
}, JSON.parse(localStorage.getItem("md_cfg") || "{}"));

var themeMode = localStorage.getItem("md_theme_mode") || "auto";
var currentTab = "All", searchQuery = "", quickFilter = "";
var selectedSet = new Set(), collapsedGroups = new Set();
var modalCtx = { sh: null, idx: -1, isNew: false }, cardDirty = false;
var onlineMode = false, syncBusy = false;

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
  Vacations: ["Сотрудник", "ДатаНачала", "ДатаОкончания", "КоличествоДней", "Статус", "Комментарий"]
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
  Vacations: { type: "group", op: "AND", children: [] }
};
var DEFAULT_SORTS = {
  All: [{ field: "ДатаВыполнения", dir: "asc" }, { field: "Приоритет", dir: "asc" }],
  Notes: [{ field: "Период", dir: "desc" }],
  Vacations: [{ field: "ДатаНачала", dir: "asc" }]
};
var filterTree = JSON.parse(localStorage.getItem("md_flt") || "null") || JSON.parse(JSON.stringify(DEFAULT_FILTERS));
var sortRules = JSON.parse(localStorage.getItem("md_srt") || "null") || JSON.parse(JSON.stringify(DEFAULT_SORTS));
var MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
var DAYS_RU = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

function saveSt() {
  localStorage.setItem("md_data", JSON.stringify(appData));
  localStorage.setItem("md_upd", fmtRuDT(getTZNow()));
}
function saveCfg() {
  localStorage.setItem("md_cfg", JSON.stringify(appSettings));
  localStorage.setItem("md_flt", JSON.stringify(filterTree));
  localStorage.setItem("md_srt", JSON.stringify(sortRules));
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
function initLockScreen() {
  LOCK.input = ""; LOCK.firstPin = ""; LOCK.busy = false; LOCK.setupStage = hasPin() ? 0 : 1;
  var ov = document.getElementById("lockOverlay"), box = document.getElementById("lockBox"), chk = document.getElementById("lockCheck");
  if (box) box.classList.remove("unlocked", "shake");
  if (chk) chk.classList.remove("show");
  if (document.getElementById("btnFace")) document.getElementById("btnFace").classList.remove("scanning");
  if (ov) { ov.classList.remove("hide-out"); ov.classList.add("show"); }
  setLockMsg("");
  updateLockUI();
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
function unlockWithAnim(method) {
  LOCK.busy = true;
  var box = document.getElementById("lockBox"), chk = document.getElementById("lockCheck"), sub = document.getElementById("lockSubText");
  if (box) box.classList.add("unlocked");
  if (chk) { chk.classList.remove("show"); void chk.offsetWidth; chk.classList.add("show"); }
  if (sub) sub.textContent = "Вход выполнен";
  setLockMsg("");
  if (navigator.vibrate) navigator.vibrate(15);
  clearTimeout(LOCK.unlockTimer);
  LOCK.unlockTimer = setTimeout(function() {
    var ov = document.getElementById("lockOverlay");
    if (ov) ov.classList.add("hide-out");
    setTimeout(function() {
      if (ov) ov.classList.remove("show", "hide-out");
      if (box) box.classList.remove("unlocked");
      if (chk) chk.classList.remove("show");
      LOCK.busy = false;
    }, 380);
  }, 720);
}
function unlockApp() {
  var ov = document.getElementById("lockOverlay");
  if (ov) ov.classList.remove("show", "hide-out");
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
    var rect = btn.getBoundingClientRect(), spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 235 && rect.top > spaceBelow) box.classList.add("drop-up");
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
function isFileMode() { return appSettings.dataMode === "file"; }
function updateConnBadge(isOn, text) {
  onlineMode = !!isOn;
  var b = document.getElementById("connBadge"); if (!b) return;
  if (!text) text = onlineMode ? "Онлайн" : (isFileMode() ? "Файл" : "Офлайн");
  var cls = onlineMode ? "online" : (/Синхронизация|Подключение/.test(text) ? "syncing" : "offline");
  b.className = "mode-badge " + cls;
  b.innerHTML = '<span class="conn-dot"></span><span class="conn-txt">' + esc(text) + '</span>';
}
function buildElUrl(path) {
  var h = String(appSettings.elHost || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return "https://" + h + "/" + String(path || "").replace(/^\/+/, "");
}
async function fetchWithTimeout(url, opts, ms) {
  var ctrl = new AbortController(), id = setTimeout(function() { ctrl.abort(); }, ms || 6000);
  try { return await fetch(url, Object.assign({}, opts, { signal: ctrl.signal })); }
  finally { clearTimeout(id); }
}
async function getElementToken() {
  if (!appSettings.elUse || !appSettings.elHost || !appSettings.elClientId) return "";
  var url = buildElUrl(appSettings.elTokenPath || "/oauth2/token");
  var auth = btoa(unescape(encodeURIComponent(appSettings.elClientId + ":" + (appSettings.elClientSecret || ""))));
  var resp = await fetchWithTimeout(url, {
    method: "POST",
    headers: { "Authorization": "Basic " + auth, "Content-Type": "application/x-www-form-urlencoded; charset=utf-8" },
    body: "grant_type=client_credentials"
  }, 6000);
  if (!resp.ok) throw new Error("HTTP " + resp.status);
  var json = await resp.json();
  return json.id_token || json.access_token || "";
}
async function postElement(endpoint, payload, isSend) {
  var tok = await getElementToken();
  if (!tok) throw new Error("Нет токена");
  var base = isSend ? (appSettings.elSendUrl || "/hs/api/") : (appSettings.elRecvUrl || "/hs/api/");
  var url = buildElUrl(base.replace(/\/?$/, "/") + endpoint);
  var opts = { method: "POST", headers: { "Authorization": "Bearer " + tok, "Content-Type": "application/json" } };
  if (payload !== undefined) opts.body = JSON.stringify(payload);
  var resp = await fetchWithTimeout(url, opts, 8000);
  if (!resp.ok) throw new Error("HTTP " + resp.status);
  return await resp.json();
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
function readQueue() { try { return JSON.parse(localStorage.getItem("md_queue") || "[]"); } catch (e) { return []; } }
function writeQueue(q) { localStorage.setItem("md_queue", JSON.stringify(q)); }
function queueElementPush(kind, item, isDelete) {
  var q = readQueue();
  q.push({ kind: kind, item: JSON.parse(JSON.stringify(item)), isDelete: !!isDelete, t: Date.now() });
  writeQueue(q);
}
function sendItemToElement(kind, item, isDelete) {
  var nowIso = toIso1C(getTZNow());
  if (kind === "All") return postElement("business", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Категория: item.КатегорияИд || "", КатегорияНаименование: item.Категория || "Общее", КатегорияОписание: "", Исполнитель: item.ИсполнительИд || "", ИсполнительНаименование: item.Исполнитель || "", ТекстДела: item.ТекстДела || "", ДатаВыполнения: toIso1C(item.ДатаВыполнения), Приоритет: PRIO_RU_TO_1C[item.Приоритет] || "Средний", ДляВсех: !!item.ДляВсех, Выполнено: item.СтатусДела === "Выполнено", СтатусДела: STAT_RU_TO_1C[item.СтатусДела] || "НеНачато" }], true);
  if (kind === "Notes") return postElement(isDelete ? "deletenotes" : "notes", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Период) || nowIso, Пользователь: item.ПользовательИд || genUUID(), ПользовательНаименование: item.ПользовательНаименование || appSettings.defEmp || "", ТекстЗаписи: isDelete ? "" : (item.ТекстЗаписи || ""), ПеренесеноВДело: !!item.ПеренесеноВДело, ДатаПереноса: toIso1C(item.ДатаПереноса) || nowIso, Удален: false }], true);
  if (kind === "Vacations") return postElement("vacation", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Сотрудник: item.СотрудникИд || "", ПользовательНаименование: item.Сотрудник || "", ДатаНачала: toIso1C(item.ДатаНачала), ДатаОкончания: toIso1C(item.ДатаОкончания), КоличествоДней: Number(item.КоличествоДней) || 0, Статус: VAC_RU_TO_1C[item.Статус] || "Черновик", Комментарий: item.Комментарий || "" }], true);
  return Promise.resolve();
}
async function flushElementQueue() {
  if (isFileMode() || !appSettings.elUse || !navigator.onLine) return;
  var q = readQueue();
  while (q.length) {
    var op = q[0];
    await sendItemToElement(op.kind, op.item, op.isDelete);
    q.shift(); writeQueue(q);
  }
}
function pushItemToElement(kind, item, isDelete) {
  if (isFileMode() || !appSettings.elUse) return;
  if (!onlineMode || !navigator.onLine) { queueElementPush(kind, item, isDelete); return; }
  sendItemToElement(kind, item, isDelete)
    .then(function() {
      flushElementQueue().catch(function() { updateConnBadge(false, navigator.onLine ? "Офлайн" : "Нет сети"); });
    })
    .catch(function() { updateConnBadge(false, navigator.onLine ? "Офлайн" : "Нет сети"); queueElementPush(kind, item, isDelete); });
}
async function syncAllFromElement(manual) {
  if (isFileMode()) {
    updateConnBadge(false, "Файл");
    if (manual) showToast("Включён режим файла (вручную)");
    return false;
  }
  if (syncBusy) return false;
  if (!appSettings.elUse || !appSettings.elHost || !appSettings.elClientId || !navigator.onLine) {
    updateConnBadge(false, navigator.onLine ? "Офлайн" : "Нет сети");
    if (manual) showToast(!appSettings.elUse || !appSettings.elHost ? "Включите обмен с 1С:Элемент в настройках" : "Нет сети — работаем с офлайн-кэшем");
    return false;
  }
  syncBusy = true; updateConnBadge(false, "Синхронизация…");
  try {
    await flushElementQueue();
    var res = await Promise.all([postElement("business"), postElement("notes"), postElement("vacation")]);
    if (Array.isArray(res[0])) appData.All = res[0].map(mapTaskFrom1C);
    if (Array.isArray(res[1])) appData.Notes = res[1].filter(function(x) { return !x.Удален; }).map(mapNoteFrom1C);
    if (Array.isArray(res[2])) appData.Vacations = res[2].map(mapVacFrom1C);
    saveSt(); updateConnBadge(true, "Онлайн");
    if (currentTab !== "Settings") renderCurrentTab();
    if (manual) showToast("Синхронизировано с 1С:Элемент");
    return true;
  } catch (e) {
    updateConnBadge(false, navigator.onLine ? "Офлайн" : "Нет сети");
    if (manual) showToast("Нет связи с 1С:Элемент — данные сохранены в офлайн-кэше");
    return false;
  } finally { syncBusy = false; }
}
function setDataMode(mode) {
  appSettings.dataMode = mode === "file" ? "file" : "auto";
  if (appSettings.dataMode === "auto" && appSettings.elHost && appSettings.elClientId) appSettings.elUse = true;
  saveCfg();
  if (appSettings.dataMode === "file") { updateConnBadge(false, "Файл"); showToast("Режим: файл (вручную)"); }
  else { showToast("Режим: авто (1С:Элемент / офлайн-кэш)"); syncAllFromElement(false); }
  if (currentTab === "Settings") renderCurrentTab();
}
var syncTimer = null;
function startSyncLoop() {
  window.addEventListener("online", function() { if (!isFileMode() && appSettings.elUse) syncAllFromElement(false); else if (!isFileMode()) updateConnBadge(false, "Офлайн"); });
  window.addEventListener("offline", function() { if (!isFileMode()) updateConnBadge(false, "Нет сети"); });
  document.addEventListener("visibilitychange", function() {
    if (!document.hidden && !isFileMode() && appSettings.elUse && navigator.onLine && !syncBusy) syncAllFromElement(false);
  });
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(function() {
    if (document.hidden || isFileMode() || !appSettings.elUse || !appSettings.elHost || !appSettings.elClientId || !navigator.onLine || syncBusy) return;
    syncAllFromElement(false);
  }, 30000);
}
