/* Мои дела — UX-слой: эффекты, умный ввод, конфликты, история, офлайн-снимок */
(function () {
  "use strict";

  function uxById(id) { return document.getElementById(id); }
  function uxEsc(s) { return typeof esc === "function" ? esc(s) : String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  /* ---------- 1. Haptic + particles ---------- */
  function uxHaptic(pattern) {
    try { if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }
  window.uxHaptic = uxHaptic;

  function uxCelebrateFrom(el) {
    try {
      if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { uxHaptic(18); return; }
      var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      var x = r && r.width ? r.left + Math.min(r.width / 2, 90) : (window.innerWidth || 360) / 2;
      var y = r && r.height ? r.top + r.height / 2 : (window.innerHeight || 640) / 2;
      var burst = document.createElement("div");
      burst.className = "ux-burst";
      burst.style.left = x + "px";
      burst.style.top = y + "px";
      for (var i = 0; i < 10; i++) {
        var s = document.createElement("i");
        var a = (Math.PI * 2 * i / 10) + (Math.random() - 0.5) * 0.5;
        var d = 26 + Math.random() * 34;
        s.style.setProperty("--dx", (Math.cos(a) * d).toFixed(1) + "px");
        s.style.setProperty("--dy", (Math.sin(a) * d - 8).toFixed(1) + "px");
        s.style.setProperty("--rot", Math.round(Math.random() * 300 - 150) + "deg");
        s.style.animationDelay = (Math.random() * 0.05).toFixed(3) + "s";
        burst.appendChild(s);
      }
      document.body.appendChild(burst);
      setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 760);
      uxHaptic([18, 24, 20]);
    } catch (e) {}
  }
  window.uxCelebrateFrom = uxCelebrateFrom;

  /* ---------- 2. Touch spotlight ---------- */
  function initTouchSpotlight() {
    var spot = uxById("touchSpot");
    if (!spot) {
      spot = document.createElement("div");
      spot.id = "touchSpot";
      spot.className = "touch-spot";
      spot.setAttribute("aria-hidden", "true");
      document.body.appendChild(spot);
    }
    var raf = 0, px = 0, py = 0, hideTm = null;
    var sel = "button, .dock-search, .csel-btn, .card-stack.collapsed, .card-stack.collapsed .stack-top, .csel-opt, .sw-undo";
    function place() {
      raf = 0;
      spot.style.transform = "translate3d(" + (px - 72) + "px," + (py - 72) + "px,0)";
    }
    function onMove(e) {
      if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      var t = e.target && e.target.closest ? e.target.closest(sel) : null;
      if (!t) { hide(); return; }
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(place);
      clearTimeout(hideTm);
      spot.classList.add("show");
    }
    function hide() {
      clearTimeout(hideTm);
      hideTm = setTimeout(function () { spot.classList.remove("show"); }, 160);
    }
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onMove, { passive: true });
    document.addEventListener("pointerup", hide, { passive: true });
    document.addEventListener("pointercancel", hide, { passive: true });
    window.addEventListener("blur", hide);
  }

  /* ---------- 4. Animated counters ---------- */
  var uxCounterState = {};
  function uxParseMoneyText(txt) {
    var s = String(txt || "").replace(/\u00a0/g, " ").replace(/\s+/g, "").replace(/,/g, ".").replace(/[^0-9.\-]/g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }
  function animateCounters(root) {
    try {
      root = root || document.getElementById("contentArea");
      if (!root || !root.querySelectorAll) return;
      var reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var els = root.querySelectorAll(".exp-group-sum, .exp-period-sum, .exp-card-amount, .stack-head-sum, .exp-group-count");
      var tabKey = (typeof currentTab !== "undefined" ? currentTab : "");
      var idx = 0;
      for (var j = 0; j < els.length && j < 90; j++) {
        var el = els[j];
        var txt = (el.textContent || "").trim();
        if (!txt) continue;
        var num = uxParseMoneyText(txt);
        if (num === null) continue;
        idx++;
        var key = tabKey + "|" + (el.className || "") + "|" + idx;
        var prev = uxCounterState[key];
        uxCounterState[key] = num;
        if (prev === undefined || Math.abs(prev - num) < 0.005 || reduce) continue;
        (function (node, from, to, orig, isMoney) {
          var start = null, dur = 180;
          function frame(ts) {
            if (start === null) start = ts;
            var p = Math.min(1, (ts - start) / dur);
            var e = 1 - Math.pow(1 - p, 3);
            var val = from + (to - from) * e;
            if (isMoney && typeof fmtMoney === "function") node.textContent = fmtMoney(Math.round(val * 100) / 100);
            else node.textContent = String(Math.round(val));
            if (p < 1) requestAnimationFrame(frame); else node.textContent = orig;
          }
          node.style.fontVariantNumeric = "tabular-nums";
          requestAnimationFrame(frame);
        })(el, prev, num, txt, txt.indexOf("₽") !== -1);
      }
    } catch (e) {}
  }
  window.animateCounters = animateCounters;

  /* ---------- 5. Sync history modal ---------- */
  function uxFmtHistTime(ts) {
    try {
      var d = new Date(ts);
      return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
    } catch (e) { return ""; }
  }
  function uxHistListHtml() {
    var hist = (typeof readSyncHistory === "function") ? readSyncHistory() : [];
    if (!hist.length) return '<div class="ux-empty">Пока нет событий синхронизации.</div>';
    return hist.map(function (h) {
      var kind = h.kind || "sync";
      var ico = kind === "upload" ? "↑" : kind === "download" ? "↓" : kind === "conflict" ? "!" : "↻";
      var label = kind === "upload" ? "Выгрузка" : kind === "download" ? "Загрузка" : kind === "conflict" ? "Конфликт" : "Синхронизация";
      return '<div class="ux-hist-row ' + (h.ok ? "ok" : "err") + '">' +
        '<span class="ux-hist-ico">' + ico + '</span>' +
        '<div class="ux-hist-main"><div class="ux-hist-text">' + uxEsc(h.text || label) + '</div><div class="ux-hist-meta">' + uxEsc(label) + ' · ' + uxEsc(uxFmtHistTime(h.t)) + '</div></div>' +
        '<span class="ux-hist-dot"></span></div>';
    }).join("");
  }
  function refreshSyncHistoryUI() {
    var box = uxById("uxHistList");
    if (box) box.innerHTML = uxHistListHtml();
  }
  window.refreshSyncHistoryUI = refreshSyncHistoryUI;
  function openSyncHistoryModal() {
    var m = uxById("mSheet"); if (!m) return;
    m.classList.remove("form-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "vac-stats-modal", "buy-modal", "buy-item-modal", "rem-modal");
    m.classList.add("list-modal");
    document.body.classList.remove("form-open", "quick-input-active");
    m.innerHTML = '<div class="m-head"><h2>История синхронизации</h2><button type="button" class="close-round" onclick="closeModal(true)">' + (typeof X_SVG !== "undefined" ? X_SVG : "×") + '</button></div>' +
      '<div class="modal-body ux-hist-body" id="uxHistList">' + uxHistListHtml() + '</div>' +
      '<div class="m-foot"><button type="button" class="btn btn-sec" onclick="closeModal(true)">Закрыть</button><button type="button" class="btn btn-pri" onclick="if(typeof doPullRefresh===\'function\'){closeModal(true);doPullRefresh();}">Синхронизировать</button></div>';
    if (typeof openModalSheet === "function") openModalSheet();
  }
  window.openSyncHistoryModal = openSyncHistoryModal;

  /* ---------- 6. Conflict resolver ---------- */
  function readConflicts() {
    try { var a = JSON.parse(localStorage.getItem("md_conflicts") || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  window.readSheetConflicts = readConflicts;
  function uxConflictPreview(kind, obj) {
    obj = obj || {};
    if (kind === "All") return (obj.ТекстДела || "Без названия") + " · " + (obj.ДатаВыполнения || "—") + " · " + (obj.СтатусДела || "");
    if (kind === "Notes") return String(obj.ТекстЗаписи || "Заметка").slice(0, 90) + " · " + (obj.Период || "");
    if (kind === "Vacations") return (obj.Сотрудник || "Сотрудник") + " · " + (obj.ДатаНачала || "") + "–" + (obj.ДатаОкончания || "") + " · " + (obj.Статус || "");
    if (kind === "Expenses") return (obj.Содержание || "Расход") + " · " + (obj.Сумма || 0) + " ₽ · " + (obj.Дата || "");
    if (kind === "Buy") return (obj.Название || "Список") + " · " + (obj.Статус || "") + " · " + (obj.Дата || "");
    return String(obj.Идентификатор || "");
  }
  function openConflictResolver() {
    var list = readConflicts();
    var m = uxById("mSheet"); if (!m) return;
    m.classList.remove("form-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "vac-stats-modal", "buy-modal", "buy-item-modal", "rem-modal");
    m.classList.add("list-modal");
    document.body.classList.remove("form-open", "quick-input-active");
    var body = "";
    if (!list.length) body = '<div class="ux-empty">Конфликтов нет — всё синхронизировано.</div>';
    else {
      body = list.map(function (c, i) {
        var fields = (c.fields || []).join(", ");
        return '<div class="ux-conflict-card">' +
          '<div class="ux-conflict-head"><span class="ux-conflict-kind">' + uxEsc(c.kind) + '</span><span class="ux-conflict-fields">' + uxEsc(fields || "разные поля") + '</span></div>' +
          '<div class="ux-conflict-side mine"><div class="ux-side-lbl">Моя версия (PWA)</div><div class="ux-side-txt">' + uxEsc(uxConflictPreview(c.kind, c.local)) + '</div></div>' +
          '<div class="ux-conflict-side remote"><div class="ux-side-lbl">Версия Google Таблицы</div><div class="ux-side-txt">' + uxEsc(uxConflictPreview(c.kind, c.remote)) + '</div></div>' +
          '<div class="ux-conflict-actions">' +
            '<button type="button" class="btn btn-pri btn-sm" onclick="resolveSheetConflict(' + i + ',\'mine\')">Моя версия</button>' +
            '<button type="button" class="btn btn-sec btn-sm" onclick="resolveSheetConflict(' + i + ',\'merge\')">Объединить</button>' +
            '<button type="button" class="btn btn-sec btn-sm" onclick="resolveSheetConflict(' + i + ',\'remote\')">Из таблицы</button>' +
          '</div></div>';
      }).join("");
    }
    m.innerHTML = '<div class="m-head"><h2>Конфликты изменений' + (list.length ? " · " + list.length : "") + '</h2><button type="button" class="close-round" onclick="closeModal(true)">' + (typeof X_SVG !== "undefined" ? X_SVG : "×") + '</button></div>' +
      '<div class="modal-body ux-conflict-body">' + body + '</div>' +
      '<div class="m-foot"><button type="button" class="btn btn-sec" onclick="closeModal(true)">Позже</button></div>';
    if (typeof openModalSheet === "function") openModalSheet();
  }
  window.openConflictResolver = openConflictResolver;

  function uxRemoveQueued(kind, id) {
    try {
      var q = (typeof readGsQueue === "function") ? readGsQueue() : [];
      q = q.filter(function (x) {
        if (!x || (x.kind || "All") !== kind) return true;
        var xid = x.action === "delete" ? x.id : (x.item && x.item.Идентификатор);
        return String(xid || "") !== String(id);
      });
      if (typeof writeGsQueue === "function") writeGsQueue(q);
    } catch (e) {}
  }
  function resolveSheetConflict(idx, mode) {
    var list = readConflicts(), c = list[idx];
    if (!c) return;
    var kind = c.kind, id = String(c.id);
    if (!Array.isArray(appData[kind])) appData[kind] = [];
    var arr = appData[kind], pos = -1;
    for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) { pos = i; break; }
    var local = c.local || {}, remote = c.remote || {};
    if (mode === "mine") {
      uxRemoveQueued(kind, id);
      if (pos < 0) arr.unshift(local); else arr[pos] = local;
      if (typeof queueSheetUpsert === "function") queueSheetUpsert(kind, local);
    } else if (mode === "remote") {
      uxRemoveQueued(kind, id);
      if (pos < 0) arr.unshift(remote); else arr[pos] = remote;
    } else {
      var merged = Object.assign({}, remote);
      Object.keys(local).forEach(function (k) {
        var v = local[k];
        if (v !== "" && v !== null && v !== undefined && v !== false) merged[k] = v;
      });
      merged.Идентификатор = id;
      if (kind === "All" || kind === "Buy") {
        if (String(local.Напоминание || "") !== String(remote.Напоминание || "")) merged.НапоминаниеОтправлено = false;
      }
      uxRemoveQueued(kind, id);
      if (pos < 0) arr.unshift(merged); else arr[pos] = merged;
      if (typeof queueSheetUpsert === "function") queueSheetUpsert(kind, merged);
    }
    list.splice(idx, 1);
    try { localStorage.setItem("md_conflicts", JSON.stringify(list)); } catch (e) {}
    try { if (typeof saveSt === "function") saveSt(); } catch (e) {}
    try { if (typeof pushSyncHistory === "function") pushSyncHistory("conflict", true, "Конфликт разрешён (" + (mode === "mine" ? "моя версия" : mode === "remote" ? "из таблицы" : "объединение") + "): " + kind + " / " + id.slice(0, 8)); } catch (e) {}
    try { if (typeof closeModal === "function") closeModal(true); } catch (e) {}
    try { if (typeof currentTab !== "undefined" && (currentTab === kind || currentTab === "Settings") && typeof renderCurrentTab === "function") renderCurrentTab(); } catch (e) {}
    if (list.length) setTimeout(openConflictResolver, 280);
    else { try { if (typeof showToast === "function") showToast("Конфликт разрешён"); } catch (e) {} }
  }
  window.resolveSheetConflict = resolveSheetConflict;
  function onSyncConflicts() {
    var list = readConflicts(); if (!list.length) return;
    try { if (typeof showToast === "function") showToast("⚠ Конфликт изменений: " + list.length); } catch (e) {}
    if (document.body.classList.contains("modal-open") || document.hidden) return;
    setTimeout(function () {
      if (!document.body.classList.contains("modal-open") && !document.hidden && readConflicts().length) openConflictResolver();
    }, 620);
  }
  window.onSyncConflicts = onSyncConflicts;

  /* ---------- 7. IndexedDB snapshot ---------- */
  var uxIdbTimer = null, uxIdbDb = null;
  function uxIdbOpen(cb) {
    try {
      if (typeof indexedDB === "undefined") return;
      if (uxIdbDb) { cb(uxIdbDb); return; }
      var req = indexedDB.open("md_pwa_store", 1);
      req.onupgradeneeded = function () { try { if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv"); } catch (e) {} };
      req.onsuccess = function () { uxIdbDb = req.result; cb(uxIdbDb); };
      req.onerror = function () {};
    } catch (e) {}
  }
  function writeIdbSnapshot() {
    try {
      var snap = { ts: Date.now(), data: { All: appData.All || [], Notes: appData.Notes || [], Vacations: appData.Vacations || [], Expenses: appData.Expenses || [], Buy: appData.Buy || [] } };
      uxIdbOpen(function (db) {
        try { var tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(snap, "snapshot"); } catch (e) {}
      });
    } catch (e) {}
  }
  function scheduleIdbSnapshot() {
    if (typeof indexedDB === "undefined" || typeof appData === "undefined") return;
    if (uxIdbTimer) clearTimeout(uxIdbTimer);
    uxIdbTimer = setTimeout(function () {
      uxIdbTimer = null;
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(writeIdbSnapshot, { timeout: 2000 });
      } else {
        setTimeout(writeIdbSnapshot, 0);
      }
    }, 1200);
  }
  window.scheduleIdbSnapshot = scheduleIdbSnapshot;

  function restoreIdbSnapshotIfNeeded() {
    try {
      if (localStorage.getItem("md_data") || typeof indexedDB === "undefined") return;
      uxIdbOpen(function (db) {
        try {
          var req = db.transaction("kv", "readonly").objectStore("kv").get("snapshot");
          req.onsuccess = function () {
            var res = req.result;
            if (!res || !res.data) return;
            if (localStorage.getItem("md_data")) return;
            ["All", "Notes", "Vacations", "Expenses", "Buy"].forEach(function (k) { appData[k] = Array.isArray(res.data[k]) ? res.data[k] : []; });
            try { saveSt(); } catch (e) {}
            try { if (typeof renderCurrentTab === "function") renderCurrentTab(); } catch (e2) {}
            try { if (typeof showToast === "function") showToast("Восстановлено из офлайн-снимка"); } catch (e3) {}
          };
        } catch (e) {}
      });
    } catch (e) {}
  }

  /* ---------- 8. PWA shortcuts / launch params ---------- */
  function handleLaunchParams() {
    try {
      if (typeof URLSearchParams === "undefined") return;
      var sp = new URLSearchParams(location.search || "");
      var tab = sp.get("tab"), action = sp.get("action"), rem = sp.get("rem");
      if (!tab && !action) return;
      var valid = ["Today", "All", "Notes", "Vacations", "Expenses", "Buy", "Settings"];
      if (tab && valid.indexOf(tab) !== -1 && typeof switchTab === "function" && typeof currentTab !== "undefined" && tab !== currentTab) switchTab(tab);
      setTimeout(function () {
        if (action === "new") {
          if (typeof openCreateModal === "function") openCreateModal();
        } else if (action === "sync") {
          if (typeof doPullRefresh === "function") doPullRefresh(); else if (typeof syncSheetData === "function") syncSheetData(true);
        } else if (action === "history") openSyncHistoryModal();
        else if (action === "conflict") openConflictResolver();
      }, tab ? 280 : 120);
      try {
        var clean = location.pathname + (rem ? "?rem=" + encodeURIComponent(rem) : "");
        if (history.replaceState) history.replaceState(null, "", clean);
      } catch (e) {}
    } catch (e) {}
  }
  window.handleLaunchParams = handleLaunchParams;
  if (window && typeof window.addEventListener === "function") window.addEventListener("load", function(){ setTimeout(handleLaunchParams, 140); });

  /* ---------- 10. Init ---------- */
  function uxInit() {
    try { initTouchSpotlight(); } catch (e) {}
    try { restoreIdbSnapshotIfNeeded(); } catch (e) {}
    try { scheduleIdbSnapshot(); } catch (e) {}
    try { if (typeof applyDayAccent === "function") applyDayAccent(); } catch (e) {}
    try { setInterval(function () { if (!document.hidden && typeof applyDayAccent === "function") applyDayAccent(); }, 10 * 60 * 1000); } catch (e) {}
    try { if (typeof animateCounters === "function") animateCounters(); } catch (e) {}
    try { if (typeof readConflicts === "function" && readConflicts().length) setTimeout(onSyncConflicts, 900); } catch (e) {}
  }
  setTimeout(uxInit, 0);
  if (window && typeof window.addEventListener === "function") window.addEventListener("load", function () {
    setTimeout(function () {
      try { if (typeof animateCounters === "function") animateCounters(); } catch (e) {}
      try { if (typeof applyDayAccent === "function") applyDayAccent(); } catch (e) {}
    }, 80);
  });
})();
