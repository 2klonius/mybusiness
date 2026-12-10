(function setupIcon() {
  window.buildAppIconDataURL = function(size, isLight) {
    var c = document.createElement("canvas"); c.width = size; c.height = size;
    var ctx = c.getContext("2d"), r = size * 0.225;
    var g = ctx.createLinearGradient(0, 0, size, size);
    if (isLight) { g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#e4e9f2"); }
    else { g.addColorStop(0, "#2c2219"); g.addColorStop(1, "#110f0d"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(0, 0, size, size, r); ctx.fill();
    ctx.strokeStyle = isLight ? "#3b6ea5" : "#e0ad63"; ctx.lineWidth = size * 0.11;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(size * 0.27, size * 0.52);
    ctx.lineTo(size * 0.44, size * 0.69);
    ctx.lineTo(size * 0.74, size * 0.34);
    ctx.stroke();
    return c.toDataURL("image/png");
  };
  var u = window.buildAppIconDataURL(180, false);
  document.getElementById("appleIcon").href = u;
  document.getElementById("favIcon").href = u;
})();

var EMPTY = { All: [], Notes: [], Vacations: [] };
var appData = JSON.parse(localStorage.getItem("md_data") || "null") || JSON.parse(JSON.stringify(EMPTY));
var lastFileName = localStorage.getItem("md_fn") || "МоиДела.xlsx";

var appSettings = Object.assign({
  tz: 3, defEmp: "", faceIdEnabled: false, faceIdCredId: "",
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
  return new Date(utc + Number(appSettings.tz || 3) * 3600000);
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
  if (meta) meta.setAttribute("content", eff === "light" ? "#eef1f6" : "#12100e");
  if (showMsg) showToast("Тема: " + (themeMode === "auto" ? "Авто (" + (eff === "light" ? "серебристая" : "золотая") + ")" : (eff === "light" ? "Серебристая" : "Золотая")));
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
    saveCfg(); showToast("Face ID подключён");
    if (currentTab === "Settings") renderCurrentTab();
  } catch (e) { showToast("Не удалось включить Face ID"); }
}
function disableFaceID() {
  appSettings.faceIdEnabled = false; appSettings.faceIdCredId = "";
  saveCfg(); showToast("Вход по Face ID отключён");
  if (currentTab === "Settings") renderCurrentTab();
}
async function verifyFaceID() {
  var sub = document.getElementById("lockSubText");
  if (!window.PublicKeyCredential || !appSettings.faceIdCredId) { unlockApp(); return; }
  try {
    var ch = new Uint8Array(32); crypto.getRandomValues(ch);
    await navigator.credentials.get({
      publicKey: {
        challenge: ch,
        allowCredentials: [{ id: b64ToBuf(appSettings.faceIdCredId), type: "public-key", transports: ["internal"] }],
        userVerification: "required", timeout: 60000
      }
    });
    unlockApp();
  } catch (e) {
    sub.textContent = "Проверка не пройдена. Нажмите кнопку ниже, чтобы повторить.";
    document.getElementById("lockBypassBtn").style.display = "inline-flex";
  }
}
function unlockApp() { document.getElementById("lockOverlay").classList.remove("show"); }
document.addEventListener("click", function(e) {
  if (!e.target.closest(".csel")) document.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); });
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
function updateConnBadge(isOn, text) {
  onlineMode = !!isOn;
  var b = document.getElementById("connBadge"); if (!b) return;
  b.textContent = text || (onlineMode ? "Онлайн · 1С:Элемент" : "Офлайн · Файл");
  b.className = "mode-badge " + (onlineMode ? "online" : "offline");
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
async function syncAllFromElement(manual) {
  if (syncBusy) return false;
  if (!appSettings.elUse || !appSettings.elHost || !navigator.onLine) {
    updateConnBadge(false, "Офлайн · Файл");
    if (manual) showToast(appSettings.elUse ? "Нет сети — работаем с файлом" : "Включите 1С:Элемент в настройках");
    return false;
  }
  syncBusy = true; updateConnBadge(false, "Синхронизация...");
  try {
    var res = await Promise.all([postElement("business"), postElement("notes"), postElement("vacation")]);
    if (Array.isArray(res[0])) appData.All = res[0].map(mapTaskFrom1C);
    if (Array.isArray(res[1])) appData.Notes = res[1].filter(function(x) { return !x.Удален; }).map(mapNoteFrom1C);
    if (Array.isArray(res[2])) appData.Vacations = res[2].map(mapVacFrom1C);
    saveSt(); updateConnBadge(true, "Онлайн · 1С:Элемент"); renderCurrentTab();
    if (manual) showToast("Синхронизировано с 1С:Элемент");
    return true;
  } catch (e) {
    updateConnBadge(false, "Офлайн · Файл");
    if (manual) showToast("Нет связи с 1С:Элемент — выберите файл Excel");
    return false;
  } finally { syncBusy = false; }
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
function pushItemToElement(kind, item, isDelete) {
  if (!onlineMode || !appSettings.elUse) return;
  var nowIso = toIso1C(getTZNow());
  if (kind === "All") postElement("business", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Категория: item.КатегорияИд || "", КатегорияНаименование: item.Категория || "Общее", КатегорияОписание: "", Исполнитель: item.ИсполнительИд || "", ИсполнительНаименование: item.Исполнитель || "", ТекстДела: item.ТекстДела || "", ДатаВыполнения: toIso1C(item.ДатаВыполнения), Приоритет: PRIO_RU_TO_1C[item.Приоритет] || "Средний", ДляВсех: !!item.ДляВсех, Выполнено: item.СтатусДела === "Выполнено", СтатусДела: STAT_RU_TO_1C[item.СтатусДела] || "НеНачато" }], true).catch(function() { updateConnBadge(false, "Офлайн · Файл"); });
  else if (kind === "Notes") postElement(isDelete ? "deletenotes" : "notes", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Период) || nowIso, Пользователь: item.ПользовательИд || genUUID(), ПользовательНаименование: item.ПользовательНаименование || appSettings.defEmp || "", ТекстЗаписи: isDelete ? "" : (item.ТекстЗаписи || ""), ПеренесеноВДело: !!item.ПеренесеноВДело, ДатаПереноса: toIso1C(item.ДатаПереноса) || nowIso, Удален: false }], true).catch(function() { updateConnBadge(false, "Офлайн · Файл"); });
  else if (kind === "Vacations") postElement("vacation", [{ Ид: item.Идентификатор || genUUID(), Дата: toIso1C(item.Дата) || nowIso, Номер: item.Номер || "", Сотрудник: item.СотрудникИд || "", ПользовательНаименование: item.Сотрудник || "", ДатаНачала: toIso1C(item.ДатаНачала), ДатаОкончания: toIso1C(item.ДатаОкончания), КоличествоДней: Number(item.КоличествоДней) || 0, Статус: VAC_RU_TO_1C[item.Статус] || "Черновик", Комментарий: item.Комментарий || "" }], true).catch(function() { updateConnBadge(false, "Офлайн · Файл"); });
}
