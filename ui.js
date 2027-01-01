function isTaskActive(it) {
  return !it.Удалена && it.СтатусДела !== "Выполнено" && it.СтатусДела !== "Отменено";
}
function getTaskDayState(it) {
  var d = parseRuDate(it.ДатаВыполнения);
  if (!d) return "none";
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (d0 < t0) return "overdue";
  if (d0 === t0) return "today";
  return "future";
}
var suppressClickUntil = 0, lastListScrollTs = 0;
window.__mdTouchAxis = null;
(function initTouchAxisLock() {
  var sx = 0, sy = 0;
  function reset() { window.__mdTouchAxis = null; }
  document.addEventListener("touchstart", function(e) {
    if (!e.touches || e.touches.length !== 1) { reset(); return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; window.__mdTouchAxis = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", function(e) {
    if (window.__mdTouchAxis || !e.touches || e.touches.length !== 1) return;
    var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.06) window.__mdTouchAxis = "h";
    else if (Math.abs(dy) > Math.abs(dx) * 1.06) window.__mdTouchAxis = "v";
  }, { passive: true, capture: true });
  document.addEventListener("touchend", reset, { passive: true, capture: true });
  document.addEventListener("touchcancel", reset, { passive: true, capture: true });
  document.addEventListener("touchmove", function(e) {
    if (window.__mdSelecting && e.cancelable) e.preventDefault();
  }, { passive: false, capture: true });
})();
var __selAuto = null, __selAutoSeq = 0;
function mdFindScrollHost(el) {
  var p = el ? el.parentElement : null;
  while (p && p !== document.body && p !== document.documentElement) {
    if (p.nodeType === 1) {
      var cs = getComputedStyle(p);
      var oy = cs.overflowY || cs.overflow || "";
      if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight + 2) return p;
    }
    p = p.parentElement;
  }
  return null;
}
function mdStopSelectionAutoScroll() {
  if (__selAuto && __selAuto.raf) cancelAnimationFrame(__selAuto.raf);
  __selAuto = null;
  window.__mdSelecting = false;
  try { document.body.classList.remove("sel-active"); } catch (e) {}
}
function mdStartSelectionAutoScroll(anchorEl, getPoint, repaint, onScroll) {
  if (__selAuto && __selAuto.raf) cancelAnimationFrame(__selAuto.raf);
  var host = mdFindScrollHost(anchorEl);
  var token = ++__selAutoSeq, lastT = 0;
  window.__mdSelecting = true;
  try { document.body.classList.add("sel-active"); } catch (e) {}
  function step(ts) {
    if (!__selAuto || __selAuto.token !== token) return;
    var pt = getPoint(); if (!pt) { __selAuto.raf = requestAnimationFrame(step); return; }
    var dt = lastT ? Math.min(2.4, Math.max(0.5, (ts - lastT) / 16.67)) : 1; lastT = ts;
    var topLimit, bottomLimit;
    if (host && host.isConnected) {
      var r = host.getBoundingClientRect(); topLimit = r.top + 36; bottomLimit = r.bottom - 36;
    } else {
      host = null;
      var hdr = document.getElementById("appHdr");
      var topBase = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) : 50;
      var dock = document.getElementById("dock");
      var dockTop = (dock && getComputedStyle(dock).display !== "none" && !document.body.classList.contains("tab-settings")) ? dock.getBoundingClientRect().top : window.innerHeight;
      topLimit = topBase + 56; bottomLimit = Math.min(window.innerHeight, dockTop) - 56;
    }
    var delta = 0;
    if (pt.y < topLimit) { var dTop = topLimit - pt.y; delta = -Math.min(30, 2 + dTop * 0.32); }
    else if (pt.y > bottomLimit) { var dBot = pt.y - bottomLimit; delta = Math.min(30, 2 + dBot * 0.32); }
    if (delta) {
      var moved = 0;
      if (host) { var before = host.scrollTop; host.scrollTop = before + delta * dt; moved = host.scrollTop - before; }
      else { var by = window.scrollY || window.pageYOffset || 0; window.scrollBy(0, delta * dt); var ay = window.scrollY || window.pageYOffset || 0; moved = ay - by; }
      if (moved) {
        if (onScroll) { try { onScroll(moved, host); } catch (e) {} }
        repaint();
      }
    }
    if (__selAuto && __selAuto.token === token) __selAuto.raf = requestAnimationFrame(step);
  }
  __selAuto = { token: token, raf: requestAnimationFrame(step) };
}
var expandedStacks = new Set(), stackRiseKey = "";
try { var __so = JSON.parse(sessionStorage.getItem("md_stack_open") || "[]"); if (Array.isArray(__so)) __so.forEach(function(k) { expandedStacks.add(String(k)); }); } catch (e) {}
function saveExpandedStacks() { try { sessionStorage.setItem("md_stack_open", JSON.stringify(Array.from(expandedStacks))); } catch (e) {} }
function resetGroupingForRefresh() {}
function stackGroupPrefix(key) {
  key = String(key || "");
  var parts = key.split("|");
  if (parts[0] === "All") return "All|";
  if (parts[0] === "Exp") return "Exp|";
  if (parts[0] === "Buy") return "Buy|" + (parts[1] || "") + "|";
  return parts[0] ? parts[0] + "|" : "";
}
var STACK_PALETTE = ["#4da3ff", "#ff8a1a", "#30d158", "#af7aff", "#ff5f8f", "#2dd4bf", "#facc15", "#94a3b8"];
function stackAccentColor(title) {
  var s = String(title || ""), h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return STACK_PALETTE[h % STACK_PALETTE.length];
}
function markStackHintSeen() {}
function maybeShowStackHint() {}
function setStackExpanded(key, on) {
  if (!key) return;
  var pref = stackGroupPrefix(key);
  var prev = expandedStacks.has(key);
  if (on) {
    Array.from(expandedStacks).forEach(function(k) { if (k !== key) expandedStacks.delete(k); });
    expandedStacks.add(key);
    markStackHintSeen();
  } else {
    expandedStacks.delete(key);
  }
  if (prev !== !!on) {
    try { if (navigator.vibrate) navigator.vibrate(on ? 10 : 6); } catch (e) {}
  }
  saveExpandedStacks();
  var changedStacks = [];
  document.querySelectorAll(".card-stack").forEach(function(el) {
    var k = el.getAttribute("data-stack-key") || "";
    var willOpen = expandedStacks.has(k);
    var wasOpen = el.classList.contains("expanded");
    if (wasOpen !== willOpen) changedStacks.push({ el: el, oldH: el.offsetHeight, willOpen: willOpen });
    el.classList.toggle("expanded", willOpen);
    el.classList.toggle("collapsed", !willOpen);
    var h = el.querySelector(".stack-head"); if (h) h.setAttribute("aria-expanded", willOpen ? "true" : "false");
  });
  changedStacks.forEach(function(info) {
    var el = info.el, newH = el.offsetHeight;
    if (!el.animate || Math.abs(newH - info.oldH) < 1) return;
    try {
      el.style.overflow = "hidden";
      var anim = el.animate([{ height: info.oldH + "px" }, { height: newH + "px" }], { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      function clear() { el.style.overflow = ""; el.style.height = ""; }
      anim.onfinish = clear; anim.oncancel = clear;
      setTimeout(function() { if (el.style.overflow === "hidden") clear(); }, 360);
    } catch (e) { el.style.overflow = ""; }
  });
}
function toggleStackEl(el, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var st = el && el.closest ? el.closest(".card-stack") : null; if (!st) return;
  setStackExpanded(st.getAttribute("data-stack-key") || "", !st.classList.contains("expanded"));
}
function addStackItemClass(html, idx) {
  var cls = "stack-item" + (idx === 0 ? " stack-top" : "");
  return String(html).replace(/^<div class="([^"]*)"/, function(m, c) { return '<div class="' + c + ' ' + cls + '"'; });
}
function cardStackHtml(key, title, count, itemHtmlList, extraCls, summary) {
  var list = itemHtmlList || [];
  var n = list.length;
  if (n <= 1) return n ? addStackItemClass(list[0], 0) : "";
  var open = expandedStacks.has(key);
  var cls = "card-stack " + (open ? "expanded" : "collapsed") + " stack-n" + Math.min(3, n);
  if (extraCls) cls += " " + extraCls;
  if (list.some(function(h) { return String(h).indexOf("away-card") !== -1; })) cls += " away-stack";
  if (stackRiseKey && stackRiseKey === key) { cls += " stack-rise"; stackRiseKey = ""; }
  var items = list.map(addStackItemClass);
  if (items.length) items[0] = items[0].replace(/^<div class="([^"]*stack-top[^"]*)"/, '<div class="$1" data-stack-count="' + n + '"');
  return '<div class="' + cls + '" data-stack-key="' + esc(key) + '">' +
    '<div class="stack-body">' + items.join("") + '</div>' +
  '</div>';
}
document.addEventListener("scroll", function() { lastListScrollTs = Date.now(); }, true);
var FLAME_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.4c.9 3.5-1.7 5.4-2.9 7.4-1.3 2.2-.9 4.8.9 6.4 1.8 1.6 4.5 1.6 6.2-.1 1.9-1.8 2-4.7.4-6.9-.6.8-1.3 1.2-2 1.4.5-3.1-.4-6-2.6-8.2Z"/></svg>';
var CAL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none"/></svg>';
var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
var stickyFadeRaf = 0;
function kbListScrollHost() {
  if (!document.body.classList.contains("kb-list")) return null;
  return document.querySelector("#mainApp .app-wrap");
}
function listScrollTop() {
  var host = kbListScrollHost();
  if (host) return host.scrollTop;
  return window.scrollY || 0;
}
function updateStickyFade() {
  var scTop = listScrollTop();
  document.body.classList.toggle("exp-hdr-cover", currentTab === "Expenses" && scTop > 2);
  document.body.classList.remove("all-hdr-cover");
  var cs = getComputedStyle(document.documentElement);
  var hdrH = parseFloat(cs.getPropertyValue("--hdr-h")) || 0;
  var dateH = parseFloat(cs.getPropertyValue("--date-h")) || 36;
  var empH = parseFloat(cs.getPropertyValue("--emp-h")) || 38;
  document.querySelectorAll(".grp-date").forEach(function(el) {
    var r = el.getBoundingClientRect(), over = hdrH - r.top;
    el.style.opacity = over > 0.5 ? String(Math.max(0, 1 - over / dateH)) : "";
    el.classList.toggle("is-stuck", over >= -1 && over < 10 && r.top >= hdrH - 2);
  });
  document.querySelectorAll(".grp-emp").forEach(function(el) {
    var r = el.getBoundingClientRect(), over = (hdrH + dateH) - r.top;
    el.style.opacity = over > 0.5 ? String(Math.max(0, 1 - over / empH)) : "";
    el.classList.toggle("is-stuck", over >= -1 && over < 10 && r.top >= (hdrH + dateH) - 2);
  });
  var tcalStuck = false;
  if (currentTab === "Today" && scTop > 2) {
    var tdates = document.querySelectorAll("#contentArea .tcal-day .tcal-date");
    for (var ti = 0; ti < tdates.length; ti++) {
      var tr = tdates[ti].getBoundingClientRect();
      if (tr.top <= hdrH + 12 && tr.bottom > hdrH - 2) { tcalStuck = true; break; }
    }
  }
  document.body.classList.toggle("tcal-hdr-cover", tcalStuck);
}
function initStickyFade() {
  function onScroll() {
    if (stickyFadeRaf) return;
    stickyFadeRaf = requestAnimationFrame(function() { stickyFadeRaf = 0; updateStickyFade(); if (typeof maybeLoadMoreAllList === "function") maybeLoadMoreAllList(); if (typeof maybeLoadMoreTodayCal === "function") maybeLoadMoreTodayCal(); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  var ma = document.getElementById("mainApp");
  if (ma) ma.addEventListener("scroll", onScroll, { passive: true });
  var aw = document.querySelector("#mainApp .app-wrap");
  if (aw) aw.addEventListener("scroll", onScroll, { passive: true });
  updateStickyFade();
}
function updateHeaderHeight() {
  var h = document.getElementById("appHdr"); if (!h) return;
  var r = h.getBoundingClientRect();
  document.documentElement.style.setProperty("--hdr-h", Math.round(r.height) + "px");
  updateStickyFade();
}
var lastKbOpen = false, lastKbList = false, lastVvh = -1, lastVvTop = -1, lastKbH = -1, lastKbBehind = -1, kbListScroll = 0;
var kbBaseH = 0, kbBaseW = 0;
function isEditableEl(el) {
  if (!el) return false;
  var tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    var t = String(el.type || "text").toLowerCase();
    return !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/.test(t);
  }
  return !!el.isContentEditable;
}
function syncQuickInputVeil() {
  if (!document.body.classList.contains("quick-input-active")) return;
  var m = document.getElementById("mSheet"), f = document.getElementById("wrap_er_desc");
  if (!m || !f) return;
  var mr = m.getBoundingClientRect(), fr = f.getBoundingClientRect();
  if (mr.height > 0) m.style.setProperty("--qi-top", Math.max(0, Math.round(fr.top - mr.top)) + "px");
}
function updateViewportVars() {
  var vv = window.visualViewport;
  var layoutH = window.innerHeight || document.documentElement.clientHeight || 0;
  var ae = document.activeElement;
  var editing = isEditableEl(ae);
  var vh = (vv && editing) ? vv.height : layoutH;
  var top = (vv && editing) ? vv.offsetTop : 0;
  var wNow = window.innerWidth || document.documentElement.clientWidth || 0;
  if (!kbBaseH || kbBaseW !== wNow) { kbBaseH = Math.max(layoutH, vh); kbBaseW = wNow; }
  else if (layoutH > kbBaseH || vh > kbBaseH) kbBaseH = Math.max(layoutH, vh);
  var kb = (vv && editing) ? Math.max(0, kbBaseH - vv.height) : 0;
  if (kb <= 80) kb = 0;
  var rvh = Math.round(vh), rtop = Math.round(top), rkb = Math.round(kb);
  var kbBehind = Math.max(0, Math.round(layoutH - vh));
  var rootStyle = document.documentElement.style;
  if (rvh !== lastVvh) { rootStyle.setProperty("--vvh", rvh + "px"); lastVvh = rvh; }
  if (rtop !== lastVvTop) { rootStyle.setProperty("--vv-top", rtop + "px"); lastVvTop = rtop; }
  if (rkb !== lastKbH) { rootStyle.setProperty("--kb-h", rkb + "px"); lastKbH = rkb; }
  if (kbBehind !== lastKbBehind) { rootStyle.setProperty("--kb-behind", kbBehind + "px"); lastKbBehind = kbBehind; }
  var kbOpen = kb > 0;
  if (kbOpen !== lastKbOpen) {
    document.body.classList.toggle("kb-open", kbOpen);
    lastKbOpen = kbOpen;
  }
  var kbList = !!(ae && ae.id === "searchIn" && (kbOpen || String(ae.value || "").trim() !== "") && !document.body.classList.contains("modal-open") && !document.body.classList.contains("form-open") && currentTab !== "Settings");
  if (kbList !== lastKbList) {
    var awKb = document.querySelector("#mainApp .app-wrap");
    if (kbList) {
      kbListScroll = window.scrollY || 0;
      document.documentElement.classList.add("kb-list");
      document.body.classList.add("kb-list");
      if (awKb) awKb.scrollTop = 0;
      try { window.scrollTo(0, 0); } catch (e) {}
    } else {
      var restoreY = kbListScroll;
      document.documentElement.classList.remove("kb-list");
      document.body.classList.remove("kb-list");
      if (awKb) awKb.scrollTop = 0;
      kbListScroll = 0;
      function restoreWindowScroll() {
        if (document.body.classList.contains("kb-list") || document.body.classList.contains("modal-open")) return;
        try { window.scrollTo(0, restoreY); } catch (e) {}
      }
      try { void document.documentElement.offsetHeight; restoreWindowScroll(); } catch (e) {}
      setTimeout(restoreWindowScroll, 0);
      setTimeout(function() { if (Math.abs((window.scrollY || 0) - restoreY) > 2) restoreWindowScroll(); }, 60);
    }
    lastKbList = kbList;
    updateStickyFade();
  }
  if (document.body.classList.contains("quick-input-active")) syncQuickInputVeil();
}
function resetKeyboardLayoutForModal() {
  var ae = document.activeElement;
  if (ae && ae.blur) { try { ae.blur(); } catch (e) {} }
  document.documentElement.classList.remove("kb-list");
  document.body.classList.remove("kb-list", "kb-open", "search-focused", "quick-input-active");
  var fullH = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
  var rootStyle = document.documentElement.style;
  if (fullH) {
    rootStyle.setProperty("--vvh", Math.round(fullH) + "px");
    lastVvh = Math.round(fullH);
  }
  rootStyle.setProperty("--vv-top", "0px");
  rootStyle.setProperty("--kb-h", "0px");
  rootStyle.setProperty("--kb-behind", "0px");
  lastVvTop = 0; lastKbH = 0; lastKbBehind = 0; lastKbOpen = false; lastKbList = false; kbListScroll = 0;
  setTimeout(updateViewportVars, 80);
  setTimeout(updateViewportVars, 360);
  setTimeout(updateViewportVars, 720);
}
function countFilterRules(node) {
  if (!node) return 0;
  if (node.type === "group") return (node.children || []).reduce(function(n, c) { return n + countFilterRules(c); }, 0);
  return 1;
}
function updateFilterSortBadges() {
  var fc = document.getElementById("filtCnt"), sc = document.getElementById("sortCnt");
  var hide = currentTab === "Settings";
  if (fc) { var fn = hide ? 0 : countFilterRules(filterTree[currentTab]); fc.textContent = fn > 0 ? String(fn) : ""; }
  if (sc) { sc.textContent = ""; }
}
function fmtDateCompact(s, withTime) {
  var d = parseRuDate(s); if (!d) return String(s || "Без даты");
  var curY = getTZNow().getFullYear();
  var base = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + (d.getFullYear() !== curY ? "." + String(d.getFullYear()).slice(-2) : "");
  if (withTime && (d.getHours() || d.getMinutes())) base += " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  return base;
}
var FUTURE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>';
var PAST_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 2.7-6.4"/><polyline points="3 4 3 10 9 10"/><polyline points="12 8 12 12 15 14"/></svg>';
function getExpenseDayState(it) {
  var d = parseRuDate(it && it.Дата);
  if (!d) return "past";
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (d0 === t0) return "today";
  return d0 > t0 ? "future" : "past";
}
var SHARE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><polyline points="7 8 12 3 17 8"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
var BELL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
var BELL_FILLED_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';
function shareBtnHtml() {
  return '<button type="button" class="icon-btn q-btn share-btn" onclick="openShareModal()" title="Поделиться" aria-label="Поделиться">' + SHARE_SVG + '</button>';
}
function renderQuickBar() {
  var qb = document.getElementById("quickBar");
  updateFilterSortBadges();
  if (!qb) return;
  if (currentTab === "Today") {
    var todayNow = getTZNow(), todayKey = todayKeyOf(todayNow);
    function isTodayOrOverdueDate(raw) {
      var d = parseRuDate(raw);
      return !!(d && todayKeyOf(d) <= todayKey);
    }
    var todayNotifyCnt = (appData.All || []).filter(function(it) {
      return isTaskActive(it) && it.Напоминание && isTodayOrOverdueDate(it.ДатаВыполнения);
    }).length +
      (appData.Buy || []).filter(function(l) {
        return isBuyListActiveForCal(l) && l.Напоминание && isTodayOrOverdueDate(l.Дата);
      }).length;
    if (quickFilter.indexOf("notifyToday") !== -1 && todayNotifyCnt === 0) quickFilter = quickFilter.filter(function(x) { return x !== "notifyToday"; });
    var todayVisitInfo = mdVisitInfo();
    var todayBolt = '<svg class="streak-bolt" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>';
    qb.innerHTML = '<button type="button" class="icon-btn q-btn notify ' + (quickFilter.indexOf("notifyToday") !== -1 ? "active" : "") + '" onclick="toggleQuickFilter(\'notifyToday\')" title="С напоминанием: ' + todayNotifyCnt + '" aria-label="Только с уведомлениями">' + BELL_SVG + (todayNotifyCnt > 0 ? '<span class="q-cnt-badge">' + todayNotifyCnt + '</span>' : '') + '</button>' +
      '<button type="button" class="icon-btn q-btn streak-q" onclick="openTodayHeroModal()" title="Серия входов: ' + todayVisitInfo.streak + '" aria-label="Серия входов: ' + todayVisitInfo.streak + '">' + todayBolt + (todayVisitInfo.streak > 0 ? '<span class="q-cnt-badge">' + todayVisitInfo.streak + '</span>' : '') + '</button>';
    updateHeaderHeight();
    return;
  }
  if (currentTab === "Notes") {
    if (quickFilter.length) quickFilter = [];
    qb.innerHTML = "";
    updateHeaderHeight();
    return;
  }
  if (currentTab === "Expenses") {
    if (quickFilter.length) quickFilter = quickFilter.filter(function(x) { return x !== "expFuture" && x !== "expPast"; });
    qb.innerHTML = '<button type="button" class="icon-btn q-btn exp-cal-btn" onclick="openExpenseCalendar()" title="Календарь расходов" aria-label="Календарь расходов"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="8" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="15" r="1.2" fill="currentColor" stroke="none"/></svg></button>' +
      '<button type="button" class="icon-btn q-btn exp-stats-btn" onclick="openExpenseStats()" title="Сводная статистика" aria-label="Сводная статистика"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="10" x2="9" y2="20"/><line x1="3" y1="15" x2="21" y2="15"/></svg></button>' +
      '';
    updateHeaderHeight();
    return;
  }
  if (currentTab === "Vacations") {
    if (quickFilter.length) quickFilter = [];
    qb.innerHTML = '<button type="button" class="icon-btn q-btn vac-chart-btn" onclick="openVacationStats()" title="График" aria-label="График"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="7" y1="14" x2="13" y2="14"/><line x1="7" y1="17" x2="17" y2="17"/></svg></button>';
    updateHeaderHeight();
    return;
  }
  if (currentTab === "Buy") {
    var buyNotifyCnt = (appData.Buy || []).filter(function(l) { return l && !l.Удалена && String(l.Напоминание || "").trim(); }).length;
    if (quickFilter.indexOf("notify") !== -1 && buyNotifyCnt === 0) quickFilter = quickFilter.filter(function(x) { return x !== "notify"; });
    qb.innerHTML = '<button type="button" class="icon-btn q-btn notify ' + (quickFilter.indexOf("notify") !== -1 ? "active" : "") + '" onclick="toggleQuickFilter(\'notify\')" title="С напоминанием: ' + buyNotifyCnt + '" aria-label="Только с уведомлениями"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' + (buyNotifyCnt > 0 ? '<span class="q-cnt-badge">' + buyNotifyCnt + '</span>' : '') + '</button>';
    updateHeaderHeight();
    return;
  }
  if (currentTab !== "All") { qb.innerHTML = ""; updateHeaderHeight(); return; }
  var ovCnt = 0, tdCnt = 0;
  (appData.All || []).forEach(function(it) {
    if (!isTaskActive(it)) return;
    var st = getTaskDayState(it);
    if (st === "overdue") ovCnt++;
    else if (st === "today") tdCnt++;
  });
    if (quickFilter.indexOf("overdue") !== -1 && ovCnt === 0) quickFilter = quickFilter.filter(function(x) { return x !== "overdue"; });
  if (quickFilter.indexOf("today") !== -1 && tdCnt === 0) quickFilter = quickFilter.filter(function(x) { return x !== "today"; });
  var notifyCnt = (appData.All || []).filter(function(it) { return isTaskActive(it) && it.Напоминание; }).length;
  var html = '<button type="button" class="icon-btn q-btn notify ' + (quickFilter.indexOf("notify") !== -1 ? "active" : "") + '" onclick="toggleQuickFilter(\'notify\')" title="С напоминанием: ' + notifyCnt + '" aria-label="Только с уведомлениями"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>' + (notifyCnt > 0 ? '<span class="q-cnt-badge">' + notifyCnt + '</span>' : '') + '</button>';
  if (ovCnt > 0) html += '<button type="button" class="icon-btn q-btn overdue ' + (quickFilter.indexOf("overdue") !== -1 ? "active" : "") + '" onclick="toggleQuickFilter(\'overdue\')" title="Просрочено: ' + ovCnt + '" aria-label="Просрочено">' + FLAME_SVG + '<span class="q-cnt-badge">' + ovCnt + '</span></button>';
  if (tdCnt > 0) html += '<button type="button" class="icon-btn q-btn today ' + (quickFilter.indexOf("today") !== -1 ? "active" : "") + '" onclick="toggleQuickFilter(\'today\')" title="Сегодня: ' + tdCnt + '" aria-label="Сегодня">' + CAL_SVG + '<span class="q-cnt-badge">' + tdCnt + '</span></button>';
  qb.innerHTML = html;
  updateHeaderHeight();
}
function animateListChange(mutator) {
  var area = document.getElementById("contentArea");
  if (!area || currentTab === "Settings") { mutator(); return; }
  var oldEls = area.querySelectorAll(".sw-wrap[data-uid]");
  if (oldEls.length > 80) { mutator(); return; }
  var prev = {};
  oldEls.forEach(function(el) {
    prev[el.dataset.uid] = el.getBoundingClientRect();
  });
  mutator();
  if (area.querySelectorAll(".sw-wrap[data-uid]").length > 220) return;
  requestAnimationFrame(function() {
    area.querySelectorAll(".sw-wrap[data-uid]").forEach(function(el) {
      var oldR = prev[el.dataset.uid], newR = el.getBoundingClientRect();
      clearTimeout(el._animCleanTm);
      if (oldR) {
        var dx = oldR.left - newR.left, dy = oldR.top - newR.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.style.transition = "none";
          el.style.transform = "translate3d(" + dx + "px," + dy + "px,0)";
          el.style.willChange = "transform";
          void el.offsetWidth;
          el.style.transition = "transform 0.18s ease-out";
          el.style.transform = "";
          el._animCleanTm = setTimeout(function() {
            el.style.transition = ""; el.style.willChange = ""; el.style.transform = "";
          }, 210);
        }
      } else {
        el.style.opacity = "0"; el.style.transform = ""; el.style.willChange = "opacity";
        void el.offsetWidth;
        el.style.transition = "opacity 0.15s ease";
        el.style.opacity = "1"; el.style.transform = "";
        el._animCleanTm = setTimeout(function() {
          el.style.transition = ""; el.style.willChange = ""; el.style.opacity = ""; el.style.transform = "";
        }, 170);
      }
    });
  });
}
function animateRemoveWraps(wraps, after) {
  wraps = (wraps || []).filter(function(el) { return el && el.isConnected && !el.classList.contains("removing"); });
  if (!wraps.length) { after(); return; }
  wraps.forEach(function(el) {
    var h = el.getBoundingClientRect().height;
    el.style.height = h + "px";
    el.classList.add("removing");
    requestAnimationFrame(function() {
      el.style.height = "0px";
      el.style.opacity = "0";
      el.style.transform = "translate3d(" + (el.classList.contains("sw-open-l") ? "-42px" : "42px") + ",0,0) scale(0.94)";
    });
  });
  setTimeout(after, 330);
}
function animateRemoveTargets(targets, after) {
  var wraps = [];
  targets.forEach(function(i) {
    var el = document.querySelector('.sw-wrap[data-tab="' + currentTab + '"][data-idx="' + i + '"]');
    if (el && wraps.indexOf(el) === -1) wraps.push(el);
  });
  animateRemoveWraps(wraps, after);
}
var saveKeepScrollInfo = null;
function saveScrollPos() {
  var kb = document.body.classList.contains("kb-list");
  if (kb) { var h = document.querySelector("#mainApp .app-wrap"); return h ? h.scrollTop : 0; }
  return window.scrollY || 0;
}
function restoreSaveScroll(info) {
  if (!info) return;
  function apply() {
    if (currentTab !== info.tab) return;
    if (document.body.classList.contains("modal-open")) return;
    var host = document.querySelector("#mainApp .app-wrap");
    if (info.kb && document.body.classList.contains("kb-list") && host) { try { host.scrollTop = info.y; } catch (e) {} return; }
    try { window.scrollTo(0, info.y); } catch (e) {}
  }
  requestAnimationFrame(apply);
  setTimeout(apply, 70);
  setTimeout(apply, 260);
  setTimeout(apply, 430);
}
var __mdSaveTransitionToken = 0, __mdSaveTransitionTimer = 0;
function saveUiTransition() {
  var info = { tab: currentTab, y: saveScrollPos(), kb: document.body.classList.contains("kb-list"), calIdx: todayCalState ? todayCalState.idx : 0 };
  window.__mdSaveKeep = info;
  window.__mdLastSaveTransitionAt = Date.now();
  var token = ++__mdSaveTransitionToken;
  if (__mdSaveTransitionTimer) clearTimeout(__mdSaveTransitionTimer);
  function doRender() {
    if (token !== __mdSaveTransitionToken) return;
    try {
      animateListChange(function() {
        renderCurrentTab();
        try { delete window.__mdSaveKeep; } catch (e) { window.__mdSaveKeep = null; }
      });
      restoreSaveScroll(info);
    } catch (e) {
      try { delete window.__mdSaveKeep; } catch (e2) { window.__mdSaveKeep = null; }
      throw e;
    }
  }
  function renderDeferred() {
    if (typeof mdBlackout === "function") mdBlackout(doRender); else doRender();
  }
  __mdSaveTransitionTimer = setTimeout(function() {
    __mdSaveTransitionTimer = 0;
    if (token !== __mdSaveTransitionToken) return;
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(renderDeferred);
    else renderDeferred();
  }, 0);
}
function toggleQuickFilter(code) {
  animateListChange(function() {
    var k = quickFilter.indexOf(code);
    if (k >= 0) quickFilter.splice(k, 1);
    else {
      quickFilter.push(code);
      if (code === "expFuture") expFutureCollapsed = false;
      if (code === "expPast") expPastCollapsed = false;
if (code === "expGeneral") expGeneralCollapsed = false;
    }
    renderCurrentTab();
  });
}
function toggleQuickFilterByUser(code) {
  if (typeof quickFilter !== "undefined") {
    var i = quickFilter.indexOf(code);
    if (i >= 0) quickFilter.splice(i, 1); else quickFilter.push(code);
    animateListChange(function() { renderCurrentTab(); });
  }
}
function cmpFilterOp(op, x, y) {
  if (op === "gt") return x > y;
  if (op === "lt") return x < y;
  if (op === "gte") return x >= y;
  return x <= y;
}
function evalFilterNode(node, row) {
  if (!node) return true;
  if (node.type === "group") {
    var ch = node.children || [];
    if (!ch.length) return true;
    return node.op === "OR" ? ch.some(function(c) { return evalFilterNode(c, row); }) : ch.every(function(c) { return evalFilterNode(c, row); });
  }
  var raw = row[node.field] !== undefined ? String(row[node.field]) : "", v = String(node.val || "");
  var a = raw.toLowerCase(), b = v.toLowerCase();
  if (node.op === "contains") return a.indexOf(b) !== -1;
  if (node.op === "not_contains") return a.indexOf(b) === -1;
  if (node.op === "eq") return a === b;
  if (node.op === "neq") return a !== b;
  if (node.field === "Сумма" || node.field === "СуммаРасхода" || node.field === "КоличествоДней") {
    var na = expNum(raw), nb = expNum(v);
    return cmpFilterOp(node.op, na, nb);
  }
  var da = parseRuDate(raw), db = parseRuDate(v);
  if (da && db) return cmpFilterOp(node.op, da.getTime(), db.getTime());
  return cmpFilterOp(node.op, a, b);
}
function compareRows(a, b, rules) {
  var prMap = { "Высокий": 1, "Средний": 2, "Низкий": 3 };
  for (var i = 0; i < rules.length; i++) {
    var f = rules[i].field, dir = rules[i].dir === "desc" ? -1 : 1, va = a[f], vb = b[f];
    if (f === "Приоритет") { var pa = prMap[va] || 9, pb = prMap[vb] || 9; if (pa !== pb) return (pa - pb) * dir; continue; }
    if (f === "Сумма" || f === "СуммаРасхода" || f === "КоличествоДней") {
      var na = Number(va) || 0, nb = Number(vb) || 0;
      if (na !== nb) return (na - nb) * dir;
      continue;
    }
    var da = parseRuDate(va), db = parseRuDate(vb);
    if (da && db) { if (da.getTime() !== db.getTime()) return (da - db) * dir; continue; }
    var cmp = String(va || "").localeCompare(String(vb || ""), "ru", { numeric: true });
    if (cmp !== 0) return cmp * dir;
  }
  return 0;
}
function onSearchInput(v) {
  searchQuery = v.trim().toLowerCase();
  document.getElementById("searchClr").style.display = v ? "flex" : "none";
  if (typeof updateViewportVars === "function") updateViewportVars();
  animateListChange(function() { renderCurrentTab(); });
}
function clearSearch() {
  document.getElementById("searchIn").value = ""; searchQuery = "";
  document.getElementById("searchClr").style.display = "none";
  if (typeof updateViewportVars === "function") updateViewportVars();
  animateListChange(function() { renderCurrentTab(); });
}
var lastPageTab = "Today";
function mdClearDayBack() {
  window.__mdDayBack = null;
  document.body.classList.remove("day-back-mode");
}
function todayCalBackToSchedule() {
  var ctx = window.__mdDayBack;
  var dateKey = ctx && ctx.dateKey ? ctx.dateKey : "";
  window.__mdDayBack = null;
  document.body.classList.remove("day-back-mode");
  switchTab("Today");
  setTimeout(function() {
    if (currentTab !== "Today") return;
    if (dateKey) todayCalScrollToDay(dateKey);
  }, 460);
}
function syncTabUI(tab) {
  if (window.__mdDayBack && window.__mdDayBack.tab !== tab && tab !== "Today") mdClearDayBack();
  var dayBack = !!(window.__mdDayBack && window.__mdDayBack.tab === tab);
  document.body.classList.toggle("day-back-mode", dayBack);
  var hdrTop = document.querySelector("#appHdr .hdr-top");
  if (hdrTop) {
    var backBtn = document.getElementById("hdrBackBtn");
    if (!backBtn) {
      backBtn = document.createElement("button");
      backBtn.type = "button"; backBtn.id = "hdrBackBtn"; backBtn.className = "icon-btn hdr-back-btn";
      backBtn.title = "Назад"; backBtn.setAttribute("aria-label", "Назад");
      backBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 18 5 12 11 6"/></svg>';
      backBtn.addEventListener("click", function(e) { if (e) { e.preventDefault(); e.stopPropagation(); } todayCalBackToSchedule(); });
      hdrTop.insertBefore(backBtn, hdrTop.firstChild);
    }
  }
  var titles = { Today: "Мой день", All: "Дела", Notes: "Блокнот", Vacations: "Отпуска", Expenses: "Расходы", Buy: "Списки", Settings: "Настройки" };
  document.getElementById("pageTitle").textContent = titles[tab] || "Дела";
  var isSet = tab === "Settings";
  var dock = document.getElementById("dock"); if (dock) dock.classList.toggle("settings-mode", isSet);
  var sb = document.getElementById("searchBox"); if (sb) sb.style.display = isSet ? "none" : "flex";
  var sortBtn = document.getElementById("btnSort"); if (sortBtn) sortBtn.style.display = "none";
  var filtBtn = document.getElementById("btnFilt"); if (filtBtn) filtBtn.style.display = (isSet || tab === "Today") ? "none" : "inline-flex";
  var scb = document.getElementById("settingsCloseBtn"); if (scb) scb.style.display = isSet ? "inline-flex" : "none";
  document.body.classList.toggle("tab-today", tab === "Today");
  document.body.classList.toggle("tab-all", tab === "All");
  document.body.classList.toggle("tab-settings", isSet);
  document.body.classList.toggle("tab-expenses", tab === "Expenses");
  document.body.classList.toggle("tab-buy", tab === "Buy");
  document.querySelectorAll(".pp-item").forEach(function(b) { b.classList.toggle("active", b.dataset.tab === tab); });
  updateFabForTab(tab);
  renderActiveFilterChips();
  renderQuickBar();
  if (typeof refreshConnBadge === "function") refreshConnBadge();
}
function updateFabForTab(tab) {
  var btn = document.getElementById("fabBtn"); if (!btn) return;
  var icons = {
    Today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    All: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    Notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="18" y2="12"/></svg>',
    Vacations: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="14" x2="12" y2="18"/><line x1="10" y1="16" x2="14" y2="16"/></svg>',
    Expenses: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/><line x1="15" y1="15" x2="18" y2="15"/></svg>',
    Buy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7h7"/><path d="M12 17h7"/><path d="M2.5 7l2 2 3.5-4"/><path d="M2.5 17l2 2 3.5-4"/></svg>'
  };
  var labels = { Today: "Новое дело", All: "Новое дело", Notes: "Новая заметка", Vacations: "Новый отпуск", Expenses: "Новый расход", Buy: "Новый список" };
  btn.innerHTML = icons[tab] || icons.All;
  var lbl = labels[tab] || "Добавить";
  btn.title = lbl; btn.setAttribute("aria-label", lbl);
}
function closeSettings() { switchTab(lastPageTab || "Today"); }
function togglePageChooser(ev) {
  if (ev) ev.stopPropagation();
  var p = document.getElementById("pagePicker");
  var show = !p.classList.contains("show");
  document.querySelectorAll(".pp-item").forEach(function(b) { b.classList.toggle("active", b.dataset.tab === currentTab); });
  p.classList.toggle("show", show);
  document.body.classList.toggle("pp-open", show);
}
function closePageChooser() { var p = document.getElementById("pagePicker"); if (p) p.classList.remove("show"); document.body.classList.remove("pp-open"); }
function pickPage(tab, idx) { closePageChooser(); switchTab(tab, idx); }
var MD_NAV_ORDER = ["Today", "All", "Notes", "Vacations", "Expenses", "Buy"];
function switchTab(tab, idx, opts) {
  closePageChooser();
  if (currentTab === tab) return;
  var pageArea = document.getElementById("contentArea");
  var reducePageMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (tab !== "All") { expandedStacks.clear(); saveExpandedStacks(); }
  var aeCur = document.activeElement;
  if (aeCur && aeCur.blur && (aeCur.tagName === "INPUT" || aeCur.tagName === "TEXTAREA")) { try { aeCur.blur(); } catch (e) {} }
  if (typeof updateViewportVars === "function") updateViewportVars();
  if (tab === "Settings") { if (currentTab && currentTab !== "Settings") lastPageTab = currentTab; }
  else lastPageTab = tab;
  var fromI = MD_NAV_ORDER.indexOf(currentTab), toI = MD_NAV_ORDER.indexOf(tab);
  var dir = (opts && opts.dir) ? opts.dir : ((fromI >= 0 && toI >= 0 && toI < fromI) ? -1 : 1);
  if (window.__mdDayBack && tab !== window.__mdDayBack.tab && tab !== "Today") mdClearDayBack();
  currentTab = tab; clearSelection();
  quickFilter = [];
  if (searchQuery) {
    searchQuery = "";
    var siS = document.getElementById("searchIn"); if (siS) siS.value = "";
    var scS = document.getElementById("searchClr"); if (scS) scS.style.display = "none";
  }
  syncTabUI(tab);
  if (!pageArea || reducePageMotion) {
    renderCurrentTab(); window.scrollTo(0, 0); return;
  }
  pageArea.style.setProperty("--pg-dir", String(dir));
  pageArea.classList.remove("page-enter", "page-leave");
  try { pageArea.style.transition = ""; pageArea.style.transform = ""; pageArea.style.opacity = ""; } catch (e) {}
  void pageArea.offsetWidth;
  pageArea.classList.add("page-leave");
  setTimeout(function() {
    renderCurrentTab(); window.scrollTo(0, 0);
    pageArea.classList.remove("page-leave");
    pageArea.classList.add("page-enter");
    requestAnimationFrame(function() { requestAnimationFrame(function() { pageArea.classList.remove("page-enter"); }); });
  }, 110);
}
function toggleGroupCollapse(key, hdrEl) {
  if (collapsedGroups.has(key)) collapsedGroups.delete(key); else collapsedGroups.add(key);
  if (hdrEl && hdrEl.nextElementSibling && hdrEl.nextElementSibling.classList.contains("grp-body")) {
    hdrEl.classList.toggle("collapsed");
    hdrEl.nextElementSibling.classList.toggle("collapsed");
    setTimeout(function() { if (typeof maybeLoadMoreAllList === "function") maybeLoadMoreAllList(); }, 360);
  } else { renderCurrentTab(); }
}
var allLazy = null;
function allDateGroupHtml(gk) {
  if (!allLazy) return "";
  var g = allLazy.groups[gk], dCol = collapsedGroups.has("d:" + gk);
  g.eOrder.sort(function(a, b) { if (allLazy.de && a === allLazy.de) return -1; if (allLazy.de && b === allLazy.de) return 1; return a.localeCompare(b, "ru"); });
  var groupCount = 0;
  g.eOrder.forEach(function(emp) { groupCount += (g.emps[emp] || []).length; });
  var empHtml = g.eOrder.map(function(emp) {
    var ek = "e:" + gk + ":" + emp, eCol = collapsedGroups.has(ek);
    var byCat = {}, catOrder = [];
    (g.emps[emp] || []).forEach(function(it) {
      var cat = String(it.Категория || "").trim() || "Без категории";
      if (!byCat[cat]) { byCat[cat] = []; catOrder.push(cat); }
      byCat[cat].push(it);
    });
    catOrder.sort(function(a, b) { return a.localeCompare(b, "ru"); });
    var stacksHtml = catOrder.map(function(cat) {
      var key = "All|" + gk + "|" + emp + "|" + cat;
      var arr = byCat[cat] || [];
      var working = [], rest = [];
      arr.forEach(function(it) { if (it.СтатусДела === "В работе") working.push(it); else rest.push(it); });
      var ordered = working.concat(rest);
      var itemsHtml = ordered.map(function(it) { return cardTask(it); });
      return cardStackHtml(key, cat, ordered.length, itemsHtml, "task-stack");
    }).join("");
    var cards = '<div class="grp-body ' + (eCol ? "collapsed" : "") + '"><div class="grp-body-in"><div class="grid">' + stacksHtml + '</div></div></div>';
    return '<div class="grp-emp-wrap" data-emp="' + esc(emp) + '"><div class="grp-emp ' + (eCol ? "collapsed" : "") + '" onclick="toggleGroupCollapse(\'' + esc(ek).replace(/'/g, "\\'") + '\',this)"><span>' + esc(emp) + '</span></div>' + cards + '</div>';
  }).join("");
  return '<div class="grp-date-wrap" data-gk="' + esc(gk) + '"><div class="grp-date ' + (gk === "overdue" ? "overdue " : "") + (dCol ? "collapsed" : "") + '" onclick="toggleGroupCollapse(\'d:' + gk + '\',this)"><span class="grp-date-title">' + esc(g.label) + '</span><span class="grp-date-count">' + groupCount + '</span></div><div class="grp-body ' + (dCol ? "collapsed" : "") + '"><div class="grp-body-in">' + empHtml + '</div></div></div>';
}
function buildAllGroupsChunk(maxCards) {
  if (!allLazy) return "";
  var html = "", cards = 0, added = 0;
  while (allLazy.idx < allLazy.gOrder.length) {
    var gk = allLazy.gOrder[allLazy.idx];
    var g = allLazy.groups[gk], gCount = 0;
    g.eOrder.forEach(function(emp) { gCount += (g.emps[emp] || []).length; });
    if (added > 0 && cards >= maxCards) break;
    allLazy.idx++;
    html += allDateGroupHtml(gk);
    cards += gCount; added++;
  }
  return html;
}
function loadMoreAllList() {
  if (!allLazy || currentTab !== "All") return false;
  if (allLazy.idx >= allLazy.gOrder.length) return false;
  var sentinel = document.getElementById("allLazySentinel"); if (!sentinel) return false;
  var html = buildAllGroupsChunk(60);
  if (!html) return false;
  sentinel.insertAdjacentHTML("beforebegin", html);
  var host = document.getElementById("allLazyHost") || document.getElementById("contentArea");
  bindCards(host);
  restorePendingRows();
  return true;
}
function maybeLoadMoreAllList() {
  if (!allLazy || currentTab !== "All") return;
  var sentinel = document.getElementById("allLazySentinel"); if (!sentinel) return;
  var host = kbListScrollHost();
  var bottom = host ? host.getBoundingClientRect().bottom : (window.innerHeight || document.documentElement.clientHeight || 0);
  var guard = 0;
  while (allLazy.idx < allLazy.gOrder.length && guard++ < 5) {
    var s = document.getElementById("allLazySentinel"); if (!s) break;
    if (s.getBoundingClientRect().top > bottom + 500) break;
    if (!loadMoreAllList()) break;
  }
}
function collectFilterRules(node, path, out) {
  if (!node) return;
  if (node.type === "group") {
    (node.children || []).forEach(function(c, i) { collectFilterRules(c, path.concat(i), out); });
  } else if (node.val !== undefined && node.val !== null && String(node.val).trim() !== "") {
    out.push({ path: path, field: node.field, op: node.op, val: node.val });
  }
}
var FILTER_OP_SHORT = { contains: "содержит", not_contains: "не содержит", eq: "=", neq: "≠", gt: ">", gte: "≥", lt: "<", lte: "≤" };
var FILTER_FIELD_SHORT = {
  ТекстДела: "Текст дела", ДатаВыполнения: "Дата выполнения", СтатусДела: "Статус", Приоритет: "Приоритет",
  Категория: "Категория", Исполнитель: "Исполнитель", ТекстЗаписи: "Текст записи", Период: "Дата записи",
  Сотрудник: "Сотрудник", ДатаНачала: "Дата начала", ДатаОкончания: "Дата окончания", КоличествоДней: "Количество дней",
  Статус: "Статус", Комментарий: "Комментарий", Содержание: "Содержание", Дата: "Дата", Сумма: "Сумма",
  Номер: "Номер", ВидРасхода: "Вид расхода", СуммаРасхода: "Сумма расхода", Название: "Название", Наименование: "Название"
};
function fieldItemsFor(tab) {
  return (FIELDS_MAP[tab] || []).map(function(f) { return { v: f, l: FILTER_FIELD_SHORT[f] || f }; });
}
function renderActiveFilterChips() {
  var box = document.getElementById("activeFilters"); if (!box) return;
  if (currentTab === "Settings") { box.innerHTML = ""; box.style.display = "none"; return; }
  var rules = []; collectFilterRules(filterTree[currentTab], [], rules);
  if (!rules.length) { box.innerHTML = ""; box.style.display = "none"; return; }
  box.style.display = "flex";
  box.innerHTML = rules.map(function(r) {
    var txt = (FILTER_FIELD_SHORT[r.field] || r.field || "") + " " + (FILTER_OP_SHORT[r.op] || r.op || "") + " " + r.val;
    return '<button type="button" class="af-chip" onclick="removeFilterChipAt(' + JSON.stringify(r.path).replace(/"/g, "&quot;") + ')" title="Убрать фильтр"><span>' + esc(txt) + '</span>' + X_SVG + '</button>';
  }).join("");
}
function removeFilterChipAt(path) {
  var parent = getNodeByPath(filterTree[currentTab], path.slice(0, -1));
  if (!parent || !parent.children) return;
  parent.children.splice(path[path.length - 1], 1);
  saveCfg();
  animateListChange(function() { renderCurrentTab(); });
}
function resetCurrentTabFilters() {
  filterTree[currentTab] = JSON.parse(JSON.stringify(DEFAULT_FILTERS[currentTab] || { type: "group", op: "AND", children: [] }));
  searchQuery = ""; quickFilter = [];
  var si = document.getElementById("searchIn"); if (si) si.value = "";
  var sc = document.getElementById("searchClr"); if (sc) sc.style.display = "none";
  saveCfg();
  animateListChange(function() { renderCurrentTab(); });
}
function skeletonHtml() {
  return '<div class="skeleton-list" aria-hidden="true"><div class="sk-card"></div><div class="sk-card"></div><div class="sk-card short"></div><div class="sk-card"></div><div class="sk-card short"></div></div>';
}
function emptyStateHtml(tab, filtered) {
  var cfg = {
    All: { title: "Пока нет дел", sub: "Добавьте первое дело — оно появится в списке", btn: "Добавить дело", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' },
    Notes: { title: "Пока нет заметок", sub: "Запишите мысль, идею или список", btn: "Добавить заметку", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>' },
    Vacations: { title: "Пока нет отпусков", sub: "Добавьте отпуск сотрудника — появится график", btn: "Добавить отпуск", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' },
    Expenses: { title: "Пока нет расходов", sub: "Добавьте первый расход — он появится здесь", btn: "Добавить расход", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/><path d="M6.5 15h4"/></svg>' },
    Buy: { title: "Пока нет списков", sub: "Создайте первый список — покупки, сборы, планы и не только", btn: "Создать список", ico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="M4 6l1 1 2-2"/><path d="M4 12l1 1 2-2"/><path d="M4 18l1 1 2-2"/></svg>' }
  };
  var c = cfg[tab] || cfg.All;
  if (filtered) {
    return '<div class="empty-card"><div class="empty-ico">' + c.ico + '</div><div class="empty-title">Ничего не найдено</div><div class="empty-sub">Попробуйте изменить отбор или строку поиска</div><div class="empty-actions"><button type="button" class="btn btn-pri btn-sm" onclick="resetCurrentTabFilters()">Сбросить отбор</button></div></div>';
  }
  return '<div class="empty-card"><div class="empty-ico">' + c.ico + '</div><div class="empty-title">' + c.title + '</div><div class="empty-sub">' + c.sub + '</div><div class="empty-actions"><button type="button" class="btn btn-pri btn-sm" onclick="openCreateModal()">' + c.btn + '</button></div></div>';
}
function maybeShowGestureHint() {
  try { if (localStorage.getItem("md_gesture_hint_seen")) return; } catch (e) {}
  if (currentTab === "Settings" || document.body.classList.contains("empty-list")) return;
  var area = document.getElementById("contentArea"); if (!area) return;
  if (!area.querySelector(".sw-wrap, .card-stack")) return;
  if (document.getElementById("gestureHint")) return;
  var el = document.createElement("div");
  el.className = "gesture-hint"; el.id = "gestureHint";
  el.innerHTML = '<div class="gh-txt">Свайп влево/вправо — действия, долгое нажатие — выделение всей стопки, нажатие на стопке — раскрыть</div><button type="button" class="gh-close" onclick="dismissGestureHint(event)" aria-label="Закрыть">' + X_SVG + '</button>';
  area.insertBefore(el, area.firstChild);
  try { localStorage.setItem("md_gesture_hint_seen", "1"); } catch (e) {}
}
function dismissGestureHint(ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var el = document.getElementById("gestureHint"); if (el) el.remove();
}
function todayKeyOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function todayCompleteTask(id) {
  var all = appData.All || [], idx = -1;
  for (var i = 0; i < all.length; i++) { if (all[i] && String(all[i].Идентификатор) === String(id)) { idx = i; break; } }
  if (idx < 0) return;
  if (all[idx].СтатусДела === "Выполнено" || all[idx].СтатусДела === "Отменено") return;
  execSwipe("done", idx);
}
var todayCalState = null, todayCalCollapsed = new Set();
var TCAL_HOUR_H = 30;
function tcalSchedBounds() {
  var f = Number(appSettings.schedFrom), t = Number(appSettings.schedTo);
  if (!isFinite(f)) f = 7;
  if (!isFinite(t)) t = 23;
  f = Math.max(0, Math.min(23, Math.round(f)));
  t = Math.max(1, Math.min(24, Math.round(t)));
  if (t <= f) t = Math.min(24, f + 1);
  return { from: f, to: t };
}
function tcalMinsTop(mins, from, hh, laneH) {
  var top = Math.round(((mins - from * 60) / 60) * hh);
  if (top < 0) top = 0;
  if (top > laneH - 22) top = Math.max(0, laneH - 22);
  return top;
}
var todayRemTimer = null, todayRemKey = "", todayRemSeconds = 0, todayRemBtn = null;
function reminderPillHtml(kind, id) {
  return '<button type="button" class="pill c-blu rem-pill rem-pill-btn" data-kind="' + kind + '" data-id="' + esc(id) + '" onclick="event.stopPropagation();todayReminderOff(this)" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()" aria-label="Выключить уведомление" title="Выключить уведомление">' + BELL_FILLED_SVG + '</button>';
}
function todayRemResetBell() {
  if (todayRemTimer) { clearTimeout(todayRemTimer); todayRemTimer = null; }
  if (todayRemBtn) { todayRemBtn.classList.remove("counting"); todayRemBtn.innerHTML = BELL_FILLED_SVG; }
  todayRemKey = ""; todayRemSeconds = 0; todayRemBtn = null;
}
function todayReminderOff(btn) {
  if (!btn) return;
  var kind = btn.getAttribute("data-kind") === "Buy" ? "Buy" : "All";
  var id = String(btn.getAttribute("data-id") || "");
  var key = kind + ":" + id;
  if (todayRemTimer && todayRemKey === key) { todayRemResetBell(); showToast("Отмена"); return; }
  todayRemResetBell();
  var arr = appData[kind] || [], item = null;
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) { item = arr[i]; break; }
  if (!item) return;
  todayRemKey = key; todayRemBtn = btn; todayRemSeconds = 3;
  btn.classList.add("counting");
  function paint() { if (todayRemBtn) todayRemBtn.textContent = String(Math.max(1, todayRemSeconds)); }
  paint();
  function step() {
    todayRemSeconds--;
    if (todayRemSeconds <= 0) {
      todayRemTimer = null;
      if (todayRemBtn) { todayRemBtn.classList.remove("counting"); todayRemBtn.innerHTML = BELL_FILLED_SVG; }
      todayRemKey = ""; todayRemBtn = null;
      var a2 = appData[kind] || [], it = null;
      for (var j = 0; j < a2.length; j++) if (a2[j] && String(a2[j].Идентификатор || "") === id) { it = a2[j]; break; }
      if (it) {
        it.Напоминание = ""; it.НапоминаниеОтправлено = false;
        saveSt();
        if (typeof queueSheetUpsert === "function") queueSheetUpsert(kind, it);
        if (typeof updateReminderBadge === "function") updateReminderBadge();
        showToast("Уведомление выключено");
        var y = saveScrollPos();
        renderCurrentTab();
        requestAnimationFrame(function() { try { window.scrollTo(0, y); } catch (e) {} });
      }
      return;
    }
    paint();
    todayRemTimer = setTimeout(step, 1000);
  }
  todayRemTimer = setTimeout(step, 1000);
}
function todayCardHtml(r, isOver) {
  var it = r.it;
  var pCls = it.Приоритет === "Высокий" ? "prio-high" : it.Приоритет === "Низкий" ? "prio-low" : "prio-mid";
  var away = isOnLeaveOrSoon(it.Исполнитель);
  var p = "";
  var idStr = String(it.Идентификатор || "");
  if (isOver) p += '<span class="pill c-red">Просрочено</span>';
  p += '<span class="pill c-red">' + fmtDate(it.ДатаВыполнения, true) + '</span>';
  if (it.Категория) p += '<span class="pill c-amb">' + esc(it.Категория) + '</span>';
  var llists = linkedListsForTask(it.Идентификатор);
  if (llists.length) {
    llists.forEach(function(l) {
      var lid = String(l.Идентификатор || "");
      p += '<button type="button" class="pill c-blu wrap link-pill" onclick="openLinkedBuyListById(\'' + esc(lid) + '\',event)" title="Открыть список">📋 ' + esc(listTitle(l)) + '</button>';
    });
  }
  var dot = it.СтатусДела === "В работе" ? '<span class="prio-dot"></span>' : "";
  var remBtn = it.Напоминание ? reminderPillHtml("All", idStr) : "";
  var inner = dot +
    '<div class="today-task-row">' +
      '<div class="today-task-left">' +
        '<button type="button" class="today-task-check" data-id="' + esc(idStr) + '" onclick="event.stopPropagation();todayCompleteTask(this.getAttribute(\'data-id\'))" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()" aria-label="Выполнить"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></button>' +
        remBtn +
      '</div>' +
      '<div class="today-task-main"><div class="card-top"><div class="card-title">' + linkify(it.ТекстДела || "Без названия") + '</div></div><div class="pills">' + p + '</div></div>' +
    '</div>';
  return wrapSwipe(inner, "All", r.idx, false, selectedSet.has(r.idx), pCls + (away ? " away-card" : ""));
}
function isBuyListActiveForCal(l) {
  return !!l && !l.Удалена && l.Статус !== "Завершен" && l.Статус !== "Отменен";
}
function todayCalBuildDays() {
  var now = getTZNow(), tKey = todayKeyOf(now), map = {}, order = [];
  var notifyOnly = (typeof currentTab !== "undefined" && currentTab === "Today" && typeof quickFilter !== "undefined" && quickFilter.indexOf("notifyToday") !== -1);
  var minKey = "", maxKey = "";
  function touchKey(k) { if (!minKey || k < minKey) minKey = k; if (!maxKey || k > maxKey) maxKey = k; }
  function ensureDay(d) {
    var dayKey = todayKeyOf(d);
    if (!map[dayKey]) {
      map[dayKey] = { key: dayKey, y: d.getFullYear(), m: d.getMonth(), day: d.getDate(), all: [], timed: [], untimed: [], lists: [] };
      order.push(dayKey);
    }
    return map[dayKey];
  }
  (appData.All || []).forEach(function(it, idx) {
    if (!it || !isTaskActive(it)) return;
    if (notifyOnly && !it.Напоминание) return;
    var d = parseRuDate(it.ДатаВыполнения); if (!d) return;
    var dayKey = todayKeyOf(d); touchKey(dayKey);
    var day = ensureDay(d);
    var rec = { it: it, idx: idx, d: d };
    day.all.push(rec);
    if (d.getHours() || d.getMinutes()) day.timed.push(rec); else day.untimed.push(rec);
  });
  (appData.Buy || []).forEach(function(l, idx) {
    if (!isBuyListActiveForCal(l)) return;
    if (notifyOnly && !l.Напоминание) return;
    var d = parseRuDate(l.Дата); if (!d) return;
    var dayKey = todayKeyOf(d); touchKey(dayKey);
    var day = ensureDay(d);
    var recL = { it: l, idx: idx, d: d, kind: "Buy" };
    if (d.getHours() || d.getMinutes()) day.timed.push(recL);
    else day.lists.push(recL);
  });
  if (!minKey) return { days: [], tKey: tKey };
  var startKey = minKey < tKey ? minKey : tKey;
  var endKey = maxKey > tKey ? maxKey : tKey;
  var sp = startKey.split("-"), ep = endKey.split("-");
  var cur = new Date(+sp[0], +sp[1] - 1, +sp[2]);
  var endD = new Date(+ep[0], +ep[1] - 1, +ep[2]);
  var guard = 0;
  while (cur.getTime() <= endD.getTime() && guard++ < 400) {
    ensureDay(cur);
    cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
  }
  order.sort();
  function prio(p) { return p === "Высокий" ? 0 : p === "Низкий" ? 2 : 1; }
  order.forEach(function(k) {
    var day = map[k];
    day.timed.sort(function(a, b) {
      var da = a.d.getHours() * 60 + a.d.getMinutes(), db = b.d.getHours() * 60 + b.d.getMinutes();
      if (da !== db) return da - db;
      var pr = prio(a.kind === "Buy" ? "Средний" : a.it.Приоритет) - prio(b.kind === "Buy" ? "Средний" : b.it.Приоритет); if (pr) return pr;
      return String(a.it.ТекстДела || a.it.Название || "").localeCompare(String(b.it.ТекстДела || b.it.Название || ""), "ru");
    });
    day.untimed.sort(function(a, b) {
      var pr = prio(a.it.Приоритет) - prio(b.it.Приоритет); if (pr) return pr;
      return String(a.it.ТекстДела || "").localeCompare(String(b.it.ТекстДела || ""), "ru");
    });
    day.lists.sort(function(a, b) {
      var da = a.d.getHours() * 60 + a.d.getMinutes(), db = b.d.getHours() * 60 + b.d.getMinutes();
      if (da !== db) return da - db;
      return String(a.it.Название || "").localeCompare(String(b.it.Название || ""), "ru");
    });
  });
  return { days: order.map(function(k) { return map[k]; }), tKey: tKey };
}
function todayCalDateLabel(day) {
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var d = new Date(day.y, day.m, day.day);
  var diff = Math.round((d.getTime() - t0) / 86400000);
  return (diff === 0 ? "Сегодня, " : diff === 1 ? "Завтра, " : "") + day.day + " " + MONTHS_RU[day.m] + (d.getFullYear() !== now.getFullYear() ? " " + d.getFullYear() : "") + " (" + DAYS_RU[d.getDay()].toLowerCase() + ")";
}
function todayCalDayHtml(day) {
  var sb = tcalSchedBounds(), fromH = sb.from, toH = sb.to;
  var hh = TCAL_HOUR_H, laneH = (toH - fromH) * hh;
  var now = getTZNow(), isToday = day.key === todayKeyOf(now);
  var tcalCol = todayCalCollapsed.has(day.key);
  var tcalTimedLists = day.timed ? day.timed.filter(function(r) { return r && r.kind === "Buy"; }).length : 0;
  var tcalTotal = day.all.length + (day.lists ? day.lists.length : 0) + tcalTimedLists;
  var html = '<section class="tcal-day' + (tcalCol ? ' collapsed' : '') + '" data-day="' + day.key + '">' +
    '<div class="grp-date tcal-date" role="button" tabindex="0" onpointerdown="todayCalDateDown(event,this)" onpointermove="todayCalDateMove(event)" onpointerup="todayCalDateUp(event,this)" onpointercancel="todayCalDateCancel()" oncontextmenu="return false" title="Нажмите — перейти к дате, удерживайте — выбрать дату"><span class="grp-date-title">' + esc(todayCalDateLabel(day)) + '</span><span class="grp-date-count">' + tcalTotal + '</span><button type="button" class="tcal-collapse-btn" onclick="todayCalToggleCollapse(event,\'' + day.key + '\')" onpointerdown="event.stopPropagation()" aria-label="' + (tcalCol ? 'Развернуть день' : 'Свернуть день') + '" aria-expanded="' + (tcalCol ? 'false' : 'true') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button></div>' +
    '<div class="tcal-day-body">';
  var headBtns = "";
  if (day.lists && day.lists.length) {
    headBtns += '<button type="button" class="tcal-untimed-btn tcal-lists-btn" onclick="openDayListsInBuy(\'' + day.key + '\')"><span class="tcal-untimed-num">' + day.lists.length + '</span><span>' + pluralRu(day.lists.length, ["список", "списка", "списков"]) + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg></button>';
  }
  if (day.untimed.length) {
    headBtns += '<button type="button" class="tcal-untimed-btn" onclick="openDayTasksInAll(\'' + day.key + '\')"><span class="tcal-untimed-num">' + day.untimed.length + '</span><span>без времени</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg></button>';
  }
  if (headBtns) html += '<div class="tcal-untimed-row">' + headBtns + '</div>';
  html += '<div class="tcal-hours"><div class="tcal-axis" style="height:' + laneH + 'px">';
  for (var h = fromH; h < toH; h++) html += '<div class="tcal-hour" style="top:' + ((h - fromH) * hh) + 'px">' + pad2(h) + ':00</div>';
  html += '</div><div class="tcal-lane" style="height:' + laneH + 'px;background-image:none" onclick="todayCalLaneClick(event,' + day.y + ',' + day.m + ',' + day.day + ')" onpointerdown="todayGhostDown(event,this)">';
  if (isToday) {
    var nowMins = now.getHours() * 60 + now.getMinutes();
    var nowTop = Math.round(((nowMins - fromH * 60) / 60) * hh);
    if (nowTop >= 0 && nowTop <= laneH) html += '<div class="tcal-now" style="top:' + nowTop + 'px"><span>сейчас</span></div>';
  }
  var timedRects = (day.timed || []).map(function(rec) {
    var d = rec.d, it = rec.it, mins = d.getHours() * 60 + d.getMinutes();
    var top = tcalMinsTop(mins, fromH, hh, laneH);
    var hasEnd = false, height = null;
    if (rec.kind !== "Buy" && it && it.ДатаОкончания) {
      var endD = parseRuDate(it.ДатаОкончания);
      if (endD && endD.getTime() > d.getTime() && endD.getFullYear() === d.getFullYear() && endD.getMonth() === d.getMonth() && endD.getDate() === d.getDate()) {
        var endMins = endD.getHours() * 60 + endD.getMinutes();
        if (endMins > mins) {
          var endTop = tcalMinsTop(endMins, fromH, hh, laneH);
          height = Math.max(30, endTop - top);
          hasEnd = true;
        }
      }
    }
    var effH = height != null ? height : 48;
    return { rec: rec, d: d, it: it, top: top, height: height, hasEnd: hasEnd, effEnd: top + effH, overlap: false };
  });
  timedRects.forEach(function(a, i) {
    for (var j = 0; j < timedRects.length; j++) {
      if (i === j) continue;
      var b = timedRects[j];
      if (a.top < b.effEnd - 2 && b.top < a.top + (a.height != null ? a.height : 48) - 2) { a.overlap = true; break; }
    }
  });
  timedRects.forEach(function(rect, i) {
    var rec = rect.rec, d = rect.d, it = rect.it, top = rect.top;
    var wrapCls = "tcal-task-wrap" + (rect.hasEnd ? " tcal-has-end" : "") + (rect.overlap ? " tcal-overlap" : "");
    var wrapStyle = "top:" + top + "px;" + (rect.height != null ? "height:" + rect.height + "px;" : "") + "z-index:" + (10 + i);
    if (rec.kind === "Buy") {
      var bGoods = it.Товары || [], bBought = 0;
      bGoods.forEach(function(g) { if (g && g.Куплено && !g.Отменено) bBought++; });
      var bBtn = '<button type="button" class="tcal-task tcal-buy-task">' +
        '<span class="tcal-task-top">' +
          '<span class="tcal-task-time">' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '</span>' +
          '<span class="tcal-task-cat">список · ' + bBought + ' из ' + bGoods.length + '</span>' +
        '</span>' +
        '<span class="tcal-task-title">' + esc(it.Название || "Новый список") + '</span>' +
      '</button>';
      html += '<div class="' + wrapCls + '" style="' + wrapStyle + '">' + wrapSwipe(bBtn, "Buy", rec.idx, false, selectedSet.has(rec.idx), "tcal-card tcal-buy-card") + '</div>';
      return;
    }
    var pCls = it.Приоритет === "Высокий" ? "prio-high" : it.Приоритет === "Низкий" ? "prio-low" : "prio-mid";
    var working = it.СтатусДела === "В работе";
    var tcat = String(it.Категория || "").trim();
    var tBtn = '<button type="button" class="tcal-task ' + pCls + (working ? ' is-working' : '') + (rect.hasEnd ? ' has-end' : '') + '">' +
      '<span class="tcal-task-top">' +
        '<span class="tcal-task-time">' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '</span>' +
        (tcat ? '<span class="tcal-task-cat">' + esc(tcat) + '</span>' : '') +
      '</span>' +
      '<span class="tcal-task-title">' + esc(it.ТекстДела || "Без названия") + '</span>' +
      (working ? '<span class="prio-dot"></span>' : '') +
    '</button>';
    html += '<div class="' + wrapCls + '" style="' + wrapStyle + '">' + wrapSwipe(tBtn, "All", rec.idx, false, selectedSet.has(rec.idx), "tcal-card") + '</div>';
  });
  html += '</div></div>';
  html += '</div></section>';
  return html;
}
function buildTodayCalChunk(maxDays) {
  if (!todayCalState) return "";
  var html = "", added = 0;
  while (todayCalState.idx < todayCalState.days.length && (added === 0 || added < maxDays)) {
    var day = todayCalState.days[todayCalState.idx++];
    html += todayCalDayHtml(day); added++;
  }
  return html;
}
function loadMoreTodayCal() {
  if (!todayCalState || currentTab !== "Today") return false;
  if (todayCalState.idx >= todayCalState.days.length) return false;
  var sentinel = document.getElementById("todayCalSentinel"); if (!sentinel) return false;
  var html = buildTodayCalChunk(2);
  if (!html) return false;
  sentinel.insertAdjacentHTML("beforebegin", html);
  if (typeof bindCards === "function") { try { bindCards(sentinel.parentNode); } catch (e) {} }
  if (todayCalState.idx >= todayCalState.days.length) { var end = document.getElementById("todayCalEnd"); if (end) end.classList.add("show"); }
  return true;
}
function maybeLoadMoreTodayCal() {
  if (!todayCalState || currentTab !== "Today") return;
  var sentinel = document.getElementById("todayCalSentinel"); if (!sentinel) return;
  var host = kbListScrollHost();
  var bottom = host ? host.getBoundingClientRect().bottom : (window.innerHeight || document.documentElement.clientHeight || 0);
  var guard = 0;
  while (todayCalState.idx < todayCalState.days.length && guard++ < 4) {
    var s = document.getElementById("todayCalSentinel"); if (!s) break;
    if (s.getBoundingClientRect().top > bottom + 500) break;
    if (!loadMoreTodayCal()) break;
  }
}
function renderTodayCalHtml() {
  var cal = todayCalBuildDays();
  var keep = (window.__mdSaveKeep && window.__mdSaveKeep.tab === "Today") ? window.__mdSaveKeep : null;
  var initialIdx = keep ? Math.max(0, Number(keep.calIdx) || 0) : 0;
  todayCalState = { days: cal.days, idx: 0, tKey: cal.tKey };
  var buildTo = Math.max(2, initialIdx + 1), chunk = "";
  while (todayCalState.idx < todayCalState.days.length && todayCalState.idx < buildTo) {
    chunk += todayCalDayHtml(todayCalState.days[todayCalState.idx++]);
  }
  if (!cal.days.length) return '<section class="today-cal-wrap"><div class="tcal-empty">На ближайшие дни планов нет</div></section>';
  return '<section class="today-cal-wrap"><div class="today-cal-head"><h3>Расписание</h3><span class="today-cal-sub">по часам</span></div><div id="todayCalHost">' + chunk + '</div><div id="todayCalEnd" class="tcal-end' + (todayCalState.idx >= todayCalState.days.length ? ' show' : '') + '">Других планов нет</div><div id="todayCalSentinel" class="lazy-sentinel" aria-hidden="true"></div></section>';
}
function openDayTasksInAll(dayKey) {
  var m = String(dayKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return;
  window.__mdDayBack = { tab: "All", dateKey: dayKey };
  var y = +m[1], mo = +m[2], da = +m[3];
  var start = fmtRuDT(new Date(y, mo - 1, da, 0, 0, 0));
  var end = fmtRuDT(new Date(y, mo - 1, da, 23, 59, 59));
  filterTree.All = { type: "group", op: "AND", children: [
    { type: "rule", field: "СтатусДела", op: "neq", val: "Выполнено" },
    { type: "rule", field: "СтатусДела", op: "neq", val: "Отменено" },
    { type: "rule", field: "ДатаВыполнения", op: "gte", val: start },
    { type: "rule", field: "ДатаВыполнения", op: "lte", val: end }
  ]};
  quickFilter = [];
  searchQuery = "";
  var si = document.getElementById("searchIn"); if (si) si.value = "";
  var sc = document.getElementById("searchClr"); if (sc) sc.style.display = "none";
  saveCfg();
  if (currentTab === "All") { syncTabUI("All"); renderCurrentTab(); try { window.scrollTo(0, 0); } catch (e) {} }
  else switchTab("All");
}
function openDayListsInBuy(dayKey) {
  var m = String(dayKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return;
  window.__mdDayBack = { tab: "Buy", dateKey: dayKey };
  var y = +m[1], mo = +m[2], da = +m[3];
  var start = fmtRuDT(new Date(y, mo - 1, da, 0, 0, 0));
  var end = fmtRuDT(new Date(y, mo - 1, da, 23, 59, 59));
  filterTree.Buy = { type: "group", op: "AND", children: [
    { type: "rule", field: "Статус", op: "neq", val: "Завершен" },
    { type: "rule", field: "Статус", op: "neq", val: "Отменен" },
    { type: "rule", field: "Дата", op: "gte", val: start },
    { type: "rule", field: "Дата", op: "lte", val: end }
  ]};
  quickFilter = [];
  searchQuery = "";
  var si = document.getElementById("searchIn"); if (si) si.value = "";
  var sc = document.getElementById("searchClr"); if (sc) sc.style.display = "none";
  saveCfg();
  if (currentTab === "Buy") { syncTabUI("Buy"); renderCurrentTab(); try { window.scrollTo(0, 0); } catch (e) {} }
  else switchTab("Buy");
}
function refreshTodayCalInPlace() {
  if (currentTab !== "Today") return false;
  var wrap = document.querySelector("#contentArea .today-cal-wrap");
  if (!wrap || !wrap.parentNode) return false;
  var keepIdx = todayCalState ? todayCalState.idx : 0;
  var prevKeep = window.__mdSaveKeep;
  window.__mdSaveKeep = { tab: "Today", calIdx: keepIdx };
  var tmp = document.createElement("div");
  try { tmp.innerHTML = renderTodayCalHtml(); } finally { window.__mdSaveKeep = prevKeep; }
  var fresh = tmp.firstElementChild;
  if (!fresh) return false;
  wrap.parentNode.replaceChild(fresh, wrap);
  if (typeof bindCards === "function") { try { bindCards(fresh); } catch (e) {} }
  requestAnimationFrame(function() { if (typeof maybeLoadMoreTodayCal === "function") maybeLoadMoreTodayCal(); });
  return true;
}
var tcDatePress = null;
function todayCalDateCancel() {
  if (!tcDatePress) return;
  clearTimeout(tcDatePress.timer);
  tcDatePress = null;
}
function todayCalDateDown(ev, el) {
  if (ev && ev.pointerType === "mouse" && ev.button !== 0) return;
  todayCalDateCancel();
  var dayEl = el && el.closest ? el.closest(".tcal-day") : null;
  var key = dayEl ? dayEl.getAttribute("data-day") : "";
  if (!key) return;
  var rec = { el: el, day: key, x: ev ? ev.clientX : 0, y: ev ? ev.clientY : 0, longFired: false, timer: null };
  rec.timer = setTimeout(function() {
    if (tcDatePress !== rec) return;
    rec.longFired = true;
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
    todayCalPickDate();
  }, 520);
  tcDatePress = rec;
}
function todayCalDateMove(ev) {
  if (!tcDatePress || tcDatePress.longFired) return;
  var dx = (ev ? ev.clientX : 0) - tcDatePress.x, dy = (ev ? ev.clientY : 0) - tcDatePress.y;
  if (Math.abs(dx) > 10 || Math.abs(dy) > 10) todayCalDateCancel();
}
function todayCalDateUp(ev, el) {
  if (!tcDatePress) return;
  var rec = tcDatePress;
  tcDatePress = null;
  clearTimeout(rec.timer);
  if (rec.longFired) { if (ev && ev.preventDefault) ev.preventDefault(); return; }
  todayCalScrollToDay(rec.day);
}
function todayCalScrollToDay(dateKey) {
  var key = String(dateKey || "");
  var el = document.querySelector('#contentArea .tcal-day[data-day="' + key + '"]');
  if (!el) { todayCalJumpToDate(key); return; }
  try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { el.scrollIntoView(); }
}
function todayCalCreateAt(y, m, day, mins) {
  if (mins < 0) mins = 0;
  if (mins > 23 * 60 + 30) mins = 23 * 60 + 30;
  var hh = Math.floor(mins / 60), mm = mins % 60;
  var dt = fmtRuDT(new Date(y, m, day, hh, mm, 0));
  closeAllSwipes();
  if (!Array.isArray(appData.All)) appData.All = [];
  var now = fmtRuDT(getTZNow()), newId = genUUID();
  appData.All.unshift({ Дата: now, ДатаВыполнения: dt, Категория: "Общее", Исполнитель: appSettings.defEmp || DEFAULT_EMP, ТекстДела: "", Приоритет: "Средний", СтатусДела: "Не начато", Напоминание: "", НапоминаниеОтправлено: false, Идентификатор: newId });
  openEdit("All", 0, true);
}
function todayCalLaneClick(ev, y, m, day) {
  if (!ev) return;
  if (Date.now() < suppressClickUntil) return;
  var tgt = ev.target;
  if (tgt && tgt.closest && tgt.closest(".tcal-task-wrap, .tcal-now, .tcal-untimed-row, .tcal-ghost")) return;
  var lane = (tgt && tgt.closest) ? tgt.closest(".tcal-lane") : null;
  if (!lane) return;
  var r = lane.getBoundingClientRect();
  if (!r.height) return;
  var sb = tcalSchedBounds();
  var yPx = Math.max(0, Math.min(r.height - 1, ev.clientY - r.top));
  var minsAbs = sb.from * 60 + yPx / r.height * (sb.to - sb.from) * 60;
  var mins = Math.floor(minsAbs / 30) * 30;
  if (mins < sb.from * 60) mins = sb.from * 60;
  if (mins > sb.to * 60 - 30) mins = sb.to * 60 - 30;
  todayCalCreateAt(y, m, day, mins);
}
var tcalGhost = null;
function todayGhostCleanup(rec) {
  if (rec && rec.timer) clearTimeout(rec.timer);
  window.removeEventListener("pointermove", todayGhostMove, true);
  window.removeEventListener("pointerup", todayGhostUp, true);
  window.removeEventListener("pointercancel", todayGhostCancel, true);
  if (rec && rec.ghost && rec.ghost.parentNode) rec.ghost.parentNode.removeChild(rec.ghost);
  document.body.classList.remove("tcal-ghost-active");
  if (tcalGhost === rec) tcalGhost = null;
}
function todayGhostPlace(rec, clientY) {
  if (!rec || !rec.lane || !rec.ghost) return;
  var r = rec.lane.getBoundingClientRect(), h = rec.laneH || r.height;
  if (!r.height) return;
  var top = Math.max(0, Math.min(r.height - 24, clientY - r.top - 14));
  rec.ghost.style.top = Math.round(top) + "px";
  var sb = tcalSchedBounds();
  var mins = sb.from * 60 + (top / r.height) * (sb.to - sb.from) * 60;
  mins = Math.floor(mins / 15) * 15;
  if (mins < sb.from * 60) mins = sb.from * 60;
  if (mins > sb.to * 60 - 15) mins = sb.to * 60 - 15;
  rec.mins = mins;
  rec.top = top;
  var lbl = rec.ghost.querySelector(".tcal-ghost-time");
  if (lbl) lbl.textContent = pad2(Math.floor(mins / 60)) + ":" + pad2(mins % 60);
}
function todayGhostDown(ev, lane) {
  if (!ev || !lane) return;
  if (ev.pointerType === "mouse" && ev.button !== 0) return;
  if (tcalDrag || document.body.classList.contains("modal-open")) return;
  var tgt = ev.target;
  if (tgt && tgt.closest && tgt.closest(".tcal-task-wrap, .tcal-now, .tcal-ghost")) return;
  var dayEl = lane.closest(".tcal-day"), key = dayEl ? dayEl.getAttribute("data-day") : "";
  if (!key) return;
  if (tcalGhost) todayGhostCleanup(tcalGhost);
  var rec = { lane: lane, dayKey: key, pid: ev.pointerId, startX: ev.clientX, startY: ev.clientY, laneH: lane.offsetHeight || lane.getBoundingClientRect().height, active: false, timer: null, ghost: null, mins: 0, top: 0 };
  tcalGhost = rec;
  rec.timer = setTimeout(function() {
    if (tcalGhost !== rec) return;
    rec.active = true;
    suppressClickUntil = Date.now() + 700;
    document.body.classList.add("tcal-ghost-active");
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
    var el = document.createElement("div");
    el.className = "tcal-ghost";
    el.innerHTML = '<span class="tcal-ghost-time"></span><span>Новое дело</span>';
    lane.appendChild(el);
    rec.ghost = el;
    todayGhostPlace(rec, rec.startY);
  }, 450);
  window.addEventListener("pointermove", todayGhostMove, true);
  window.addEventListener("pointerup", todayGhostUp, true);
  window.addEventListener("pointercancel", todayGhostCancel, true);
}
function todayGhostMove(ev) {
  if (!tcalGhost || (tcalGhost.pid !== undefined && ev.pointerId !== undefined && ev.pointerId !== tcalGhost.pid)) return;
  if (!tcalGhost.active) {
    if (Math.abs(ev.clientX - tcalGhost.startX) > 10 || Math.abs(ev.clientY - tcalGhost.startY) > 10) todayGhostCleanup(tcalGhost);
    return;
  }
  if (ev.cancelable) ev.preventDefault();
  todayGhostPlace(tcalGhost, ev.clientY);
}
function todayGhostCancel(ev) {
  if (!tcalGhost) return;
  var rec = tcalGhost;
  if (rec.active) suppressClickUntil = Date.now() + 400;
  todayGhostCleanup(rec);
}
function todayGhostUp(ev) {
  if (!tcalGhost) return;
  var rec = tcalGhost, active = rec.active, mins = rec.mins, key = rec.dayKey;
  if (rec.pid !== undefined && ev.pointerId !== undefined && rec.pid !== ev.pointerId) return;
  if (!active) { todayGhostCleanup(rec); return; }
  if (ev.cancelable) ev.preventDefault();
  todayGhostCleanup(rec);
  suppressClickUntil = Date.now() + 500;
  var parts = String(key || "").split("-");
  if (parts.length !== 3) return;
  todayCalCreateAt(+parts[0], +parts[1] - 1, +parts[2], mins);
}
function todayCalToggleCollapse(ev, key) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  key = String(key || "");
  if (!key) return;
  if (todayCalCollapsed.has(key)) todayCalCollapsed.delete(key); else todayCalCollapsed.add(key);
  var el = document.querySelector('#contentArea .tcal-day[data-day="' + key + '"]');
  if (!el) return;
  var col = todayCalCollapsed.has(key);
  el.classList.toggle("collapsed", col);
  var btn = el.querySelector(".tcal-collapse-btn");
  if (btn) {
    btn.setAttribute("aria-expanded", col ? "false" : "true");
    btn.setAttribute("aria-label", col ? "Развернуть день" : "Свернуть день");
  }
}
function todayCalPickDate() {
  todayCalDateCancel();
  var tKey = todayCalState ? todayCalState.tKey : todayKeyOf(getTZNow());
  var now = getTZNow(), base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var m = document.getElementById("mSheet"); if (!m) return;
  var btns = "";
  for (var off = 0; off <= 7; off++) {
    if (off === 6) continue;
    var dt = new Date(base.getTime() + off * 86400000);
    var lbl = off === 0 ? "Сегодня" : off === 1 ? "Завтра" : off === 7 ? "Через неделю" : DAYS_RU[dt.getDay()];
    var dkey = toInD(dt);
    btns += '<button type="button" class="btn btn-sec" style="justify-content:flex-start" onclick="todayCalJumpToDate(\'' + dkey + '\')">' + lbl + " (" + pad2(dt.getDate()) + "." + pad2(dt.getMonth() + 1) + ')</button>';
  }
  modalCtx = { sh: null, idx: -1, isNew: false };
  document.body.classList.remove("form-open");
  m.classList.remove("form-modal", "list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-modal", "buy-item-modal", "vac-stats-modal", "rem-modal", "stats-filters-hidden");
  m.innerHTML = '<div class="m-head"><h2>Перейти к дате</h2><button type="button" class="close-round" title="Закрыть" aria-label="Закрыть" onclick="closeModal(true)">' + X_SVG + '</button></div>' +
    '<div style="display:flex;flex-direction:column;gap:7px">' + btns + '</div>' +
    '<div class="fg"><label>Или выберите дату</label><input type="date" class="fc" id="tcalJumpDate" value="' + tKey + '" /></div>' +
    '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="todayCalJumpToDate((document.getElementById(\'tcalJumpDate\')||{}).value)">Перейти</button></div>';
  openModalSheet();
}
function todayCalJumpToDate(dateKey) {
  var m = String(dateKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return;
  dateKey = m[1] + "-" + m[2] + "-" + m[3];
  var mc = document.getElementById("mOv");
  if (mc && mc.classList.contains("show")) closeModal(true);
  if (currentTab !== "Today") { switchTab("Today"); return; }
  var cal = todayCalBuildDays(), days = cal.days.slice(), found = -1;
  for (var i = 0; i < days.length; i++) if (days[i].key === dateKey) { found = i; break; }
  if (found < 0) {
    var synth = { key: dateKey, y: +m[1], m: +m[2] - 1, day: +m[3], all: [], timed: [], untimed: [], lists: [] };
    var ins = days.length;
    for (var j = 0; j < days.length; j++) if (days[j].key > dateKey) { ins = j; break; }
    days.splice(ins, 0, synth); found = ins;
  }
  var wrap = document.querySelector("#contentArea .today-cal-wrap");
  if (!wrap || !wrap.parentNode) return;
  todayCalState = { days: days, idx: 0, tKey: cal.tKey };
  var buildTo = Math.max(2, found + 1), chunk = "";
  while (todayCalState.idx < days.length && todayCalState.idx < buildTo) chunk += todayCalDayHtml(days[todayCalState.idx++]);
  var freshHtml = '<section class="today-cal-wrap"><div class="today-cal-head"><h3>Расписание</h3><span class="today-cal-sub">по часам</span></div><div id="todayCalHost">' + chunk + '</div><div id="todayCalEnd" class="tcal-end' + (todayCalState.idx >= days.length ? ' show' : '') + '">Других планов нет</div><div id="todayCalSentinel" class="lazy-sentinel" aria-hidden="true"></div></section>';
  var tmp = document.createElement("div"); tmp.innerHTML = freshHtml;
  var fresh = tmp.firstElementChild;
  if (!fresh) return;
  wrap.parentNode.replaceChild(fresh, wrap);
  if (typeof bindCards === "function") { try { bindCards(fresh); } catch (e) {} }
  requestAnimationFrame(function() {
    var el = fresh.querySelector('.tcal-day[data-day="' + dateKey + '"]');
    if (el) { try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { el.scrollIntoView(); } }
    setTimeout(function() { if (typeof maybeLoadMoreTodayCal === "function") maybeLoadMoreTodayCal(); }, 120);
  });
}
function refreshTodayBackground() {
  if (currentTab !== "Today") return false;
  var y = saveScrollPos(), calIdx = todayCalState ? todayCalState.idx : 0;
  var prevKeep = window.__mdSaveKeep;
  window.__mdSaveKeep = { tab: "Today", calIdx: calIdx };
  try { renderCurrentTab(); } finally { window.__mdSaveKeep = prevKeep; }
  requestAnimationFrame(function() { if (currentTab === "Today") { try { window.scrollTo(0, y); } catch (e) {} } });
  setTimeout(function() { if (currentTab === "Today") { try { window.scrollTo(0, y); } catch (e) {} } }, 80);
  return true;
}
setInterval(function() {
  if (document.hidden) return;
  if (currentTab !== "Today") return;
  var now = getTZNow(), tKey = todayKeyOf(now);
  var el = document.querySelector('.tcal-day[data-day="' + tKey + '"] .tcal-now');
  if (!el) return;
  var mins = now.getHours() * 60 + now.getMinutes();
  var sbNow = tcalSchedBounds();
  var nTop = Math.round(((mins - sbNow.from * 60) / 60) * TCAL_HOUR_H);
  var laneEl = el.parentNode;
  if (nTop >= 0 && (!laneEl || nTop <= (laneEl.offsetHeight || 9999))) el.style.top = nTop + 'px';
}, 30000);
function openTodayHeroModal() {
  var now = getTZNow(), tKey = todayKeyOf(now);
  var info = mdVisitInfo();
  var visitSet = {};
  mdReadVisits().forEach(function(ts) { visitSet[mdTZDateKey(ts)] = 1; });
  visitSet[tKey] = 1;
  var wd = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  function monthHtml(y, m) {
    var first = new Date(y, m, 1);
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var startCol = (first.getDay() + 6) % 7;
    var html = '<div class="hero-cal-month"><div class="hero-cal-month-title">' + (MONTHS_NOM_RU[m] || MONTHS_RU[m]) + (y !== now.getFullYear() ? ' ' + y : '') + '</div><div class="hero-cal-grid">';
    wd.forEach(function(w) { html += '<div class="hero-cal-wd">' + w + '</div>'; });
    for (var i = 0; i < startCol; i++) html += '<div class="hero-cal-cell hero-cal-blank"></div>';
    for (var d = 1; d <= daysInMonth; d++) {
      var dt = new Date(y, m, d), k = todayKeyOf(dt);
      var cls = "hero-cal-cell", tip = d + ' ' + MONTHS_RU[m];
      if (k > tKey) { cls += " future"; }
      else if (visitSet[k]) { cls += " visited"; tip += ' — заходил'; }
      else { cls += " miss"; tip += ' — не заходил'; }
      if (k === tKey) cls += " today";
      html += '<div class="' + cls + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + d + '</div>';
    }
    html += '</div></div>';
    return html;
  }
  var streakWord = pluralRu(info.streak, ['день', 'дня', 'дней']);
  var monthSet = {};
  Object.keys(visitSet).forEach(function(k) {
    var mm = String(k).match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (mm) monthSet[mm[1] + "-" + mm[2]] = { y: +mm[1], m: +mm[2] - 1 };
  });
  monthSet[tKey.slice(0, 7)] = { y: now.getFullYear(), m: now.getMonth() };
  var monthKeys = Object.keys(monthSet).sort().reverse();
  var monthsHtml = monthKeys.map(function(mk) { return monthHtml(monthSet[mk].y, monthSet[mk].m); }).join("");
  var m = document.getElementById("mSheet"); if (!m) return;
  document.body.classList.remove("form-open");
  m.classList.remove("form-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-modal", "buy-item-modal", "vac-stats-modal", "rem-modal", "stats-filters-hidden", "exp-cal-modal");
  m.classList.add("list-modal", "hero-info-modal");
  m.innerHTML = '<div class="m-head"><h2>Мой день</h2><button type="button" class="close-round" onclick="closeModal(true)" title="Закрыть" aria-label="Закрыть">' + X_SVG + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="hero-info-streak-big"><b>' + info.streak + '</b><span>' + streakWord + ' без пропусков</span></div>' +
      '<div class="hero-cal-months">' + monthsHtml + '</div>' +
    '</div>';
  openModalSheet();
}
function openExpenseCalendar() {
  var now = getTZNow(), tKey = todayKeyOf(now);
  var wd = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  var dayTotals = {};
  (appData.Expenses || []).forEach(function(doc) {
    if (!doc || doc.Удалена) return;
    var d = parseRuDate(doc.Дата); if (!d) return;
    var k = todayKeyOf(d), s = expenseTotal(doc);
    dayTotals[k] = round2((dayTotals[k] || 0) + s);
  });
  var monthSet = {};
  Object.keys(dayTotals).forEach(function(k) {
    var p = String(k).split("-");
    if (p.length === 3) monthSet[p[0] + "-" + p[1]] = { y: +p[0], m: +p[1] - 1 };
  });
  monthSet[tKey.slice(0, 7)] = { y: now.getFullYear(), m: now.getMonth() };
  var monthKeys = Object.keys(monthSet).sort().reverse();
  function shortMoney(v) { return expMoney(v).replace(/\s*₽$/, ""); }
  function monthHtml(y, m) {
    var first = new Date(y, m, 1);
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var startCol = (first.getDay() + 6) % 7;
    var mTotal = 0;
    for (var d0 = 1; d0 <= daysInMonth; d0++) { var k0 = y + "-" + pad2(m + 1) + "-" + pad2(d0); if (dayTotals[k0]) mTotal = round2(mTotal + dayTotals[k0]); }
    var html = '<div class="exp-cal-month"><div class="exp-cal-month-title">' + (MONTHS_NOM_RU[m] || MONTHS_RU[m]) + (y !== now.getFullYear() ? ' ' + y : '') + '<span class="exp-cal-month-sum">' + esc(shortMoney(mTotal)) + ' ₽</span></div><div class="exp-cal-grid">';
    wd.forEach(function(w) { html += '<div class="exp-cal-wd">' + w + '</div>'; });
    for (var i = 0; i < startCol; i++) html += '<div class="exp-cal-cell exp-cal-blank"></div>';
    for (var d = 1; d <= daysInMonth; d++) {
      var dt = new Date(y, m, d), k = todayKeyOf(dt), total = dayTotals[k] || 0;
      var cls = "exp-cal-cell", tip = d + ' ' + MONTHS_RU[m];
      if (k > tKey) cls += " future";
      if (total > 0) {
        var lvl = total <= 5000 ? "lv-green" : total <= 10000 ? "lv-yellow" : total <= 20000 ? "lv-red" : "lv-over";
        cls += " has-sum exp-cal-" + lvl;
        if (!(k > tKey)) cls += " colored";
        tip += ' — ' + fmtMoney(total);
      }
      if (k === tKey) cls += " today";
      html += '<div class="' + cls + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"><span class="exp-cal-day">' + d + '</span>' + (total > 0 ? '<span class="exp-cal-sum">' + esc(shortMoney(total)) + '</span>' : '') + '</div>';
    }
    html += '</div></div>';
    return html;
  }
  var m = document.getElementById("mSheet"); if (!m) return;
  document.body.classList.remove("form-open");
  m.classList.remove("form-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-modal", "buy-item-modal", "vac-stats-modal", "rem-modal", "stats-filters-hidden", "hero-info-modal");
  m.classList.add("list-modal", "exp-cal-modal");
  m.innerHTML = '<div class="m-head"><h2>Календарь расходов</h2><button type="button" class="close-round" onclick="closeModal(true)" title="Закрыть" aria-label="Закрыть">' + X_SVG + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="hero-cal-months exp-cal-months">' + monthKeys.map(function(mk) { return monthHtml(monthSet[mk].y, monthSet[mk].m); }).join("") + '</div>' +
    '</div>';
  openModalSheet();
}

function renderTodayPage(area) {
  var now = getTZNow(), tKey = todayKeyOf(now);
  var notifyOnly = quickFilter.indexOf("notifyToday") !== -1;
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  var overdue = [], dueToday = [], doneToday = 0, noDate = 0;
  (appData.All || []).forEach(function(it, idx) {
    if (!it || it.Удалена) return;
    var d = parseRuDate(it.ДатаВыполнения);
    if (!d) { if (isTaskActive(it)) noDate++; return; }
    var dk = todayKeyOf(d);
    if (dk === tKey) {
      if (isTaskActive(it)) { if (!notifyOnly || it.Напоминание) dueToday.push({ it: it, idx: idx }); }
      else if (it.СтатусДела === "Выполнено") doneToday++;
    } else if (dk < tKey && isTaskActive(it) && (!notifyOnly || it.Напоминание)) overdue.push({ it: it, idx: idx });
  });
  function prioRank(p) { return p === "Высокий" ? 0 : p === "Низкий" ? 2 : 1; }
  function cmpToday(a, b) {
    var da = parseRuDate(a.it.ДатаВыполнения), db = parseRuDate(b.it.ДатаВыполнения);
    var pr = prioRank(a.it.Приоритет) - prioRank(b.it.Приоритет);
    if (pr) return pr;
    if (da && db && da - db) return da - db;
    return String(a.it.ТекстДела || "").localeCompare(String(b.it.ТекстДела || ""), "ru");
  }
  overdue.sort(cmpToday); dueToday.sort(cmpToday);
  var taskRows = overdue.concat(dueToday);
  var shownTasks = dueToday.slice(0, 6);
  if (shownTasks.length < 6) shownTasks = shownTasks.concat(overdue.slice(0, 6 - shownTasks.length));
  var totalPlan = overdue.length + dueToday.length + doneToday;
  var pct = totalPlan ? Math.round(doneToday * 100 / totalPlan) : 0;

  var expToday = [], expSum = 0;
  var expTypesToday = [];
  (appData.Expenses || []).forEach(function(doc, idx) {
    if (!doc || doc.Удалена) return;
    var d = parseRuDate(doc.Дата);
    if (d && todayKeyOf(d) === tKey) {
      expToday.push({ it: doc, idx: idx }); expSum += expenseTotal(doc);
      (doc.Расходы || []).forEach(function(r) { var n=String(r.ВидРасходаНаименование||"").trim(); if(n && expTypesToday.indexOf(n) < 0) expTypesToday.push(n); });
    }
  });
  expToday.sort(function(a, b) { return (parseRuDate(b.it.Дата) || 0) - (parseRuDate(a.it.Дата) || 0); });

  var listRows = [];
  (appData.Buy || []).forEach(function(l, idx) {
    if (!l || l.Удалена) return;
    if (notifyOnly && !l.Напоминание) return;
    var closed = l.Статус === "Завершен" || l.Статус === "Отменен";
    var goods = l.Товары || [], bought = 0;
    goods.forEach(function(g) { if (g && g.Куплено && !g.Отменено) bought++; });
    var d = parseRuDate(l.Дата), isToday = !!(d && todayKeyOf(d) === tKey);
    var isOverdue = !!(d && todayKeyOf(d) < tKey);
    if (!closed && d && todayKeyOf(d) <= tKey) listRows.push({ it: l, idx: idx, bought: bought, total: goods.length, isToday: isToday, isOverdue:isOverdue, closed: closed });
  });
  listRows.sort(function(a, b) {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
    if (a.closed !== b.closed) return a.closed ? 1 : -1;
    return (parseRuDate(b.it.Дата) || 0) - (parseRuDate(a.it.Дата) || 0);
  });
  var activeLists = listRows.filter(function(x) { return !x.closed; }), shownLists = listRows.slice(0, 3);

  var vacNow = [], vacSoon = [];
  (appData.Vacations || []).forEach(function(v, idx) {
    if (!v || v.Удалена || v.Статус === "Отменен") return;
    var ds = parseRuDate(v.ДатаНачала) || parseRuDate(v.Дата), de = parseRuDate(v.ДатаОкончания) || ds;
    if (!ds) return;
    var s0 = new Date(ds.getFullYear(), ds.getMonth(), ds.getDate()).getTime();
    var e0 = de ? new Date(de.getFullYear(), de.getMonth(), de.getDate()).getTime() : s0;
    if (s0 <= t0 && e0 >= t0) vacNow.push({ it: v, idx: idx });
    else if (s0 > t0 && s0 - t0 <= 30 * 86400000) vacSoon.push({ it: v, idx: idx, days: Math.round((s0 - t0) / 86400000), start: s0 });
  });
  vacSoon.sort(function(a, b) { return a.start - b.start; });
  var vacSoonLimit = Math.min(vacSoon.length, Math.max(0, 3 - Math.min(3, vacNow.length)));

  var noteRows = [];
  (appData.Notes || []).forEach(function(n, idx) { if (n && !n.Удалена) noteRows.push({ it: n, idx: idx }); });
  noteRows.sort(function(a, b) { return (parseRuDate(b.it.Период) || 0) - (parseRuDate(a.it.Период) || 0); });
  noteRows = noteRows.slice(0, 2);

  var displayTasks = dueToday.concat(overdue);
  var tasksHtml = '<section class="bento-card bento-tasks"><div class="bento-head"><h3>Дела на сегодня' + (taskRows.length ? ' <span class="bento-badge">' + taskRows.length + '</span>' : '') + '</h3><button type="button" class="bento-link" onclick="switchTab(\'All\')">Все дела →</button></div>';
  if (displayTasks.length) {
    var tMap = {}, tOrder = [];
    displayTasks.forEach(function(r) {
      var cat = String(r.it.Категория || "").trim() || "Без категории";
      if (!tMap[cat]) { tMap[cat] = []; tOrder.push(cat); }
      tMap[cat].push(r);
    });
    tOrder.sort(function(a, b) { return a.localeCompare(b, "ru"); });
    tasksHtml += '<div class="bento-task-list">' + tOrder.map(function(cat) {
      var arr = tMap[cat];
      var itemsHtml = arr.map(function(r) { return todayCardHtml(r, overdue.indexOf(r) !== -1); });
      return cardStackHtml("Today|" + cat, cat, arr.length, itemsHtml, "task-stack");
    }).join('') + '</div>';
  } else {
    tasksHtml += '<div class="bento-empty">' + (notifyOnly ? 'Дел с напоминанием нет' : 'На сегодня дел нет') + '</div>';
  }
  tasksHtml += '</section>';

  var expHtml = '<section class="bento-card bento-expenses"><div class="bento-head"><h3>Расходы</h3><button type="button" class="bento-link" onclick="switchTab(\'Expenses\')">Открыть →</button></div>' +
    '<button type="button" class="bento-big" onclick="' + (expToday.length ? 'openExpenseDoc(' + expToday[0].idx + ')' : 'openCreateExpense(true)') + '">' + esc(fmtMoney(round2(expSum))) + '</button>' +
    '';
  var tyNames = [];
  expToday.forEach(function(r) { expDocTypeNames(r.it).split(", ").forEach(function(n) { if (n && tyNames.indexOf(n) === -1) tyNames.push(n); }); });
  expHtml += '<div class="bento-types">' + esc(tyNames.join(", ") || "Сегодня расходов нет") + '</div>';
  expHtml += '</section>';

  var listsHtml = '<section class="bento-card bento-lists"><div class="bento-head"><h3>Списки' + (activeLists.length ? ' <span class="bento-badge">' + activeLists.length + '</span>' : '') + '</h3><button type="button" class="bento-link" onclick="switchTab(\'Buy\')">Открыть →</button></div>';
  if (shownLists.length) {
    listsHtml += '<div class="bento-list-rows">' + shownLists.map(function(r) {
      var p = r.total ? Math.round(r.bought * 100 / r.total) : 0;
      var idStr = String(r.it.Идентификатор || "");
      var inner = '<div class="bento-list-row' + (r.closed ? ' closed' : '') + '">' +
        (r.it.Напоминание ? reminderPillHtml("Buy", idStr) : "") +
        '<div class="bento-list-main"><div class="bento-list-top"><span class="bento-list-name">' + esc(listTitle(r.it)) + '</span><span class="bento-list-cnt">' + r.bought + '/' + r.total + '</span></div>' +
        '<div class="bento-progress"><i style="width:' + p + '%"></i></div></div></div>';
      return wrapSwipe(inner, "Buy", r.idx, false, selectedSet.has(r.idx), "today-buy-swipe");
    }).join('') + '</div>';
  } else listsHtml += '<div class="bento-empty">' + (notifyOnly ? 'Списков с напоминанием нет' : 'Активных списков нет') + '</div>';
  listsHtml += '</section>';

  var vacHtml = '<section class="bento-card bento-vac"><div class="bento-head"><h3>Отпуска</h3><button type="button" class="bento-link" onclick="switchTab(\'Vacations\')">Открыть →</button></div>';
  if (vacNow.length) {
    vacHtml += '<div class="bento-vac-list">' + vacNow.slice(0, 3).map(function(r) {
      var v = r.it, de = parseRuDate(v.ДатаОкончания);
      return '<button type="button" class="bento-vac-row now" onclick="openEdit(\'Vacations\',' + r.idx + ')"><span class="bento-vac-dot"></span><span class="bento-vac-body"><b>' + esc(v.Сотрудник || "Сотрудник") + '</b><small>' + (de ? 'до ' + de.getDate() + ' ' + MONTHS_RU[de.getMonth()] : '') + '</small></span></button>';
    }).join('') + '</div>';
  }
  if (vacSoon.length) {
    vacHtml += '<div class="bento-vac-list">' + vacSoon.slice(0, vacSoonLimit).map(function(r) {
      var v = r.it, ds = parseRuDate(v.ДатаНачала) || parseRuDate(v.Дата);
      return '<button type="button" class="bento-vac-row" onclick="openEdit(\'Vacations\',' + r.idx + ')"><span class="bento-vac-dot soon"></span><span class="bento-vac-body"><b>' + esc(v.Сотрудник || "Сотрудник") + '</b><small>с ' + (ds ? ds.getDate() + ' ' + MONTHS_RU[ds.getMonth()] : '') + '</small></span></button>';
    }).join('') + '</div>';
  }
  if (!vacNow.length && !vacSoon.length) vacHtml += '<div class="bento-empty">Сегодня все на месте</div>';
  vacHtml += '</section>';

  var notesHtml = '<section class="bento-card bento-notes"><div class="bento-head"><h3>Блокнот</h3><button type="button" class="bento-link" onclick="switchTab(\'Notes\')">Открыть →</button></div>';
  if (noteRows.length) {
    notesHtml += '<div class="bento-note-list">' + noteRows.map(function(r) {
      var txt = String(r.it.ТекстЗаписи || "").trim();
      return '<button type="button" class="bento-note-row" onclick="openEdit(\'Notes\',' + r.idx + ')"><span class="bento-note-txt">' + esc(txt || "Пустая заметка") + '</span><small>' + fmtDate(r.it.Период, true) + '</small></button>';
    }).join('') + '</div>';
  } else notesHtml += '<div class="bento-empty">Заметок пока нет</div>';
  notesHtml += '</section>';

  var calHtml = renderTodayCalHtml();
  var ovBannerHtml = overdueBannerHtml();
  area.innerHTML = ovBannerHtml + '<div class="today-bento">' + expHtml + listsHtml + vacHtml + notesHtml + tasksHtml + '</div>' + calHtml;
  bindCards(area);
  requestAnimationFrame(function() { if (typeof maybeLoadMoreTodayCal === "function") maybeLoadMoreTodayCal(); });
}
function globalSearchHay(tab, it) {
  if (tab === "Expenses") return expDocSearchText(it) + " " + String(it.Дата || "") + " " + String(it.Содержание || "");
  if (tab === "Buy") {
    return [it.Название || "", it.Дата || "", it.Статус || "", it.Напоминание || ""].join(" ") + " " + linkedTasksForList(it).map(function(t) { return [t.ТекстДела || "", t.Категория || "", t.Исполнитель || ""].join(" "); }).join(" ");
  }
  if (tab === "Notes") return [it.ТекстЗаписи || "", it.Период || "", it.Дата || ""].join(" ");
  if (tab === "Vacations") return [it.Сотрудник || "", it.Комментарий || "", it.Статус || "", it.ДатаНачала || "", it.ДатаОкончания || ""].join(" ");
  return [it.ТекстДела || "", it.Категория || "", it.Исполнитель || "", it.Приоритет || "", it.СтатусДела || "", it.ДатаВыполнения || "", it.ДатаОкончания || "", it.Повтор || "", it.Напоминание || ""].join(" ");
}
function renderGlobalSearch(area) {
  var q = searchQuery;
  var sections = [
    { tab: "All", title: "Дела", empty: "Дел не найдено" },
    { tab: "Buy", title: "Списки", empty: "Списков не найдено" },
    { tab: "Notes", title: "Блокнот", empty: "Заметок не найдено" },
    { tab: "Vacations", title: "Отпуска", empty: "Отпусков не найдено" },
    { tab: "Expenses", title: "Расходы", empty: "Расходов не найдено" }
  ];
  var html = "", total = 0;
  sections.forEach(function(sec) {
    var tab = sec.tab, raw = appData[tab] || [], rows = [];
    for (var i = 0; i < raw.length; i++) {
      var it = raw[i];
      if (!it || it.Удалена) continue;
      if (String(globalSearchHay(tab, it)).toLowerCase().indexOf(q) === -1) continue;
      rows.push({ it: it, i: i });
    }
    if (!rows.length) return;
    total += rows.length;
    var cards = rows.map(function(r) {
      var obj = Object.assign({ _i: r.i }, r.it);
      if (tab === "All") return cardTask(obj);
      if (tab === "Buy") return cardBuy(obj);
      if (tab === "Notes") return cardNote(obj);
      if (tab === "Vacations") return cardVac(obj);
      if (tab === "Expenses") { obj.ВидРасхода = expDocTypeNames(r.it); return cardExp(obj); }
      return "";
    }).join("");
    html += '<section class="gsearch-section" data-gs-tab="' + tab + '"><div class="gsearch-head"><span class="gsearch-title">' + sec.title + '</span><span class="gsearch-count">' + rows.length + '</span></div><div class="grid gsearch-grid">' + cards + '</div></section>';
  });
  document.body.classList.remove("empty-list");
  document.body.classList.remove("list-long");
  document.body.classList.toggle("gsearch-mode", true);
  if (!total) {
    document.body.classList.add("empty-list");
    area.innerHTML = '<div class="empty-card"><div class="empty-title">Ничего не найдено</div><div class="empty-sub">Поиск идёт по всем разделам. Попробуйте изменить запрос.</div></div>';
  } else {
    area.innerHTML = '<div class="gsearch-wrap"><div class="gsearch-summary">Найдено: ' + total + ' по запросу «' + esc(q) + '»</div>' + html + '</div>';
  }
  updateHeaderHeight();
  bindCards(area);
  restorePendingRows();
  if (typeof animateCounters === "function") { try { animateCounters(area); } catch (e) {} }
}
function overdueList() {
  var out = [];
  (appData.All || []).forEach(function(it, i) {
    if (!it || it.Удалена) return;
    if (isTaskActive(it) && getTaskDayState(it) === "overdue") out.push({ it: it, idx: i });
  });
  return out;
}
function overdueBannerHtml() {
  var list = overdueList();
  if (!list.length) return "";
  var active = quickFilter.indexOf("overdue") !== -1;
  return '<div class="overdue-banner' + (active ? ' active' : '') + '">' +
    '<button type="button" class="ovb-main" onclick="toggleQuickFilter(\'overdue\')"><span class="ovb-ico">🔥</span><span class="ovb-txt">Просрочено <b>' + list.length + '</b></span><span class="ovb-sub">' + (active ? 'показать все' : 'показать только') + '</span></button>' +
    '<button type="button" class="ovb-move" onclick="moveOverdueToToday()">На сегодня</button>' +
  '</div>';
}
function moveOverdueToToday() {
  var list = overdueList();
  if (!list.length) { showToast("Просроченных дел нет"); return; }
  var now = getTZNow();
  var todayKey = todayKeyOf(now);
  var moved = 0;
  list.forEach(function(rec) {
    var it = rec.it;
    var d = parseRuDate(it.ДатаВыполнения);
    var h = d ? d.getHours() : 9, m = d ? d.getMinutes() : 0;
    if (h === 0 && m === 0) h = 9;
    var nd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
    var oldVal = it.ДатаВыполнения;
    var newVal = fmtRuDT(nd);
    if (it.ДатаОкончания) {
      var shifted = shiftTaskEndAfterDateChange(oldVal, it.ДатаОкончания, newVal);
      it.ДатаОкончания = shifted || "";
    }
    it.ДатаВыполнения = newVal;
    if (it.Напоминание) {
      var oldRem = parseRuDate(it.Напоминание);
      var od = parseRuDate(oldVal);
      if (oldRem && od) {
        var delta = oldRem.getTime() - od.getTime();
        it.Напоминание = fmtRuDT(new Date(nd.getTime() + (delta > 0 ? delta : 0)));
      } else it.Напоминание = newVal;
      it.НапоминаниеОтправлено = false;
    }
    moved++;
    saveSt();
    queueSheetUpsert("All", it);
  });
  if (quickFilter.indexOf("overdue") !== -1) quickFilter = quickFilter.filter(function(x) { return x !== "overdue"; });
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  if (typeof checkDueReminders === "function") checkDueReminders();
  showToast("Перенесено на сегодня: " + moved);
  animateListChange(function() { renderCurrentTab(); });
}
function renderCurrentTab() {
  renderActiveFilterChips();
  renderQuickBar();
  var area = document.getElementById("contentArea");
  if (currentTab !== "All") allLazy = null;
  if (currentTab === "Settings") { document.body.classList.remove("empty-list"); document.body.classList.remove("gsearch-mode"); renderActiveFilterChips(); renderSettings(area); return; }
  if (searchQuery) { renderGlobalSearch(area); return; }
  document.body.classList.remove("gsearch-mode");
  if (currentTab === "Today") {
    shareListCache = [];
    document.body.classList.remove("empty-list");
    document.body.classList.remove("list-long");
    renderTodayPage(area);
    restorePendingRows();
    updateHeaderHeight();
    if (typeof animateCounters === "function") { try { animateCounters(area); } catch (e) {} }
    return;
  }
  var raw = appData[currentTab] || [], list = [];
  for (var i = 0; i < raw.length; i++) {
    var it = raw[i];
    var pActive = typeof pendingSwipes !== "undefined" && pendingSwipes.some(function(r) { return r.tabAt === currentTab && r.targets.indexOf(i) !== -1; });
    if (it.Удалена && !pActive) continue;
    if (!pActive) {
      if (currentTab === "All" && quickFilter.length) {
        if (!isTaskActive(it)) continue;
        if (quickFilter.indexOf("notify") !== -1 && !it.Напоминание) continue;
        var dayF = quickFilter.filter(function(x) { return x === "overdue" || x === "today"; });
        if (dayF.length && dayF.indexOf(getTaskDayState(it)) === -1) continue;
      }
      if (currentTab === "Expenses" && quickFilter.length) {
        var expSt = getExpenseDayState(it);
        if (expSt === "future" && quickFilter.indexOf("expFuture") === -1) continue;
        if (expSt === "past" && quickFilter.indexOf("expPast") === -1) continue;
      }
      if (currentTab === "Buy" && quickFilter.length) {
        if (quickFilter.indexOf("notify") !== -1 && !String(it.Напоминание || "").trim()) continue;
      }
      var testObj = it;
      if (currentTab === "Expenses") testObj = Object.assign({}, it, { ВидРасхода: expDocTypeNames(it) });
      if (!evalFilterNode(filterTree[currentTab], testObj)) continue;
      if (searchQuery) {
        var hay = currentTab === "Expenses" ? expDocSearchText(it) : Object.values(it).join(" ");
        if (currentTab === "Buy") hay += " " + linkedTasksForList(it.Идентификатор).map(taskTitle).join(" ");
        if (hay.toLowerCase().indexOf(searchQuery) === -1) continue;
      }
    }
    var itemObj = Object.assign({ _i: i }, it);
    if (currentTab === "Expenses") { itemObj._search = expDocSearchText(it); itemObj.ВидРасхода = expDocTypeNames(it); }
    list.push(itemObj);
  }
  list.sort(function(a, b) { return compareRows(a, b, sortRules[currentTab] || []); });
  shareListCache = currentTab === "Today" ? [] : list.slice();
  if (!list.length) {
    if (currentTab === "All") allLazy = null;
    if (!raw.length && window.__initialSyncPending && navigator.onLine) {
      document.body.classList.remove("empty-list");
      area.innerHTML = skeletonHtml();
      updateHeaderHeight();
      return;
    }
    var rawHas = raw.some(function(x) { return !x.Удалена; });
    document.body.classList.remove("list-long");
    document.body.classList.add("empty-list");
    area.innerHTML = emptyStateHtml(currentTab, !!(rawHas || searchQuery || quickFilter.length));
    updateHeaderHeight();
    if (document.body.classList.contains("kb-list")) {
      var awKb = document.querySelector("#mainApp .app-wrap"); if (awKb) awKb.scrollTop = 0;
    } else if (window.scrollY > 0) window.scrollTo(0, 0);
    return;
  }
  document.body.classList.remove("empty-list");
  document.body.classList.toggle("list-long", list.length > 120);
  if (currentTab === "Expenses") {
    area.innerHTML = renderExpensesList(list);
  } else if (currentTab === "Buy") {
    area.innerHTML = renderBuyLists(list);
  } else if (currentTab === "All") {
    var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var groups = {}, gOrder = [];
    list.forEach(function(it) {
      var d = parseRuDate(it.ДатаВыполнения), gk = "nodate", gl = "Без даты", ord = 9e15;
      if (d) {
        var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        if (d0 < t0 && isTaskActive(it)) { gk = "overdue"; gl = "Просрочено"; ord = -1; }
        else {
          gk = toInD(d); ord = d0;
          var diff = Math.round((d0 - t0) / 86400000);
          var dayFull = DAYS_RU[d.getDay()].toLowerCase();
          gl = (diff === 0 ? "Сегодня, " : diff === 1 ? "Завтра, " : "") + d.getDate() + " " + MONTHS_RU[d.getMonth()] + " (" + dayFull + ")";
        }
      }
      if (!groups[gk]) { groups[gk] = { label: gl, order: ord, emps: {}, eOrder: [] }; gOrder.push(gk); }
      var emp = (it.Исполнитель || "Без сотрудника").trim();
      if (!groups[gk].emps[emp]) { groups[gk].emps[emp] = []; groups[gk].eOrder.push(emp); }
      groups[gk].emps[emp].push(it);
    });
    gOrder.sort(function(a, b) { return groups[a].order - groups[b].order; });
    var de = (appSettings.defEmp || "").trim();
    allLazy = { groups: groups, gOrder: gOrder, idx: 0, de: de };
    var initialHtml = buildAllGroupsChunk(60);
    area.innerHTML = overdueBannerHtml() + '<div id="allLazyHost"><div class="all-lazy-list">' + initialHtml + '</div><div id="allLazySentinel" class="lazy-sentinel" aria-hidden="true"></div></div>';
  } else if (currentTab === "Notes") area.innerHTML = '<div class="grid">' + list.map(cardNote).join("") + '</div>';
  else if (currentTab === "Vacations") {
    var vmOrder = [], vmMap = {};
    list.forEach(function(it) {
      var d = parseRuDate(it.ДатаНачала) || parseRuDate(it.Дата);
      var k = d ? (d.getFullYear() + "-" + pad2(d.getMonth() + 1)) : "nodate";
      if (!vmMap[k]) { vmMap[k] = []; vmOrder.push(k); }
      vmMap[k].push(it);
    });
    area.innerHTML = '<div class="grid">' + vmOrder.map(function(k) {
      var arr = vmMap[k];
      var itemsHtml = arr.map(cardVac);
      return cardStackHtml("Vac|" + k, k, arr.length, itemsHtml, "vac-stack");
    }).join("") + '</div>';
  }
  updateHeaderHeight();
  bindCards();
  restorePendingRows();
  stackRiseKey = "";
  maybeShowStackHint();
  maybeShowGestureHint();
  if (typeof animateCounters === "function") { try { animateCounters(area); } catch (e) {} }
  if (currentTab === "All") requestAnimationFrame(function() { maybeLoadMoreAllList(); });
  if (currentTab === "Today") requestAnimationFrame(function() { if (typeof maybeLoadMoreTodayCal === "function") maybeLoadMoreTodayCal(); });
}

/* ---------- Поделиться ---------- */
var shareListCache = [];
var SHARE_TABS = {
  All: { title: "Дела", shareTitle: "Дела", opts: [
    { k: "text", l: "Текст дела", on: true },
    { k: "date", l: "Дата и время", on: false },
    { k: "emp", l: "Исполнитель", on: false },
    { k: "cat", l: "Категория", on: false },
    { k: "lists", l: "Списки", on: false }
  ]},
  Notes: { title: "Заметка", shareTitle: "Заметка", opts: [
    { k: "text", l: "Текст записи", on: true }
  ]},
  Expenses: { title: "Расходы", shareTitle: "Расходы", opts: [
    { k: "date", l: "Дата", on: true },
    { k: "rows", l: "Список расходов (вид, описание, сумма)", on: true }
  ]},
  Buy: { title: "Список", shareTitle: "Список", opts: [
    { k: "title", l: "Название", on: true },
    { k: "date", l: "Дата", on: true },
    { k: "items", l: "Группы и записи", on: true },
    { k: "done", l: "Выполненные", on: true },
    { k: "canceled", l: "Отменённые", on: true }
  ]}
};
var shareState = { tab: "All", items: [], opts: {} };
function openShareModal() {
  var tab = currentTab, cfg = SHARE_TABS[tab];
  if (!cfg) return;
  var list = (shareListCache || []).slice();
  if (selectedSet.size) list = list.filter(function(it) { return selectedSet.has(it._i); });
  if (!list.length) { showToast("Нечего отправить"); return; }
  openShareSheet(tab, list);
}
function openShareSheet(tab, list) {
  var cfg = SHARE_TABS[tab];
  if (!cfg || !list || !list.length) return;
  shareState = { tab: tab, items: list, opts: {} };
  cfg.opts.forEach(function(o) { shareState.opts[o.k] = !!o.on; });
  renderShareModal();
  var ov = document.getElementById("shareOv");
  if (ov) { ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show"); }
  if (typeof lockBodyScroll === "function") lockBodyScroll();
}
function shareCardHtml() {
  return '<button type="button" class="close-round share-round" title="Поделиться" aria-label="Поделиться" onclick="shareCurrentCard()">' + SHARE_SVG + '</button>';
}
function shareCurrentCard() {
  var m = document.getElementById("mSheet");
  if (m && m.classList.contains("rem-modal") && reminderCtx.kind && reminderCtx.id) {
    var rit = findReminderItem(reminderCtx.kind, reminderCtx.id);
    if (rit) { openShareSheet(reminderCtx.kind === "Buy" ? "Buy" : "All", [rit]); return; }
  }
  if (m && m.classList.contains("exp-doc-modal") && expDraft) { openShareSheet("Expenses", [expDraft]); return; }
  if (m && m.classList.contains("buy-modal") && buyCtx.draft) { openShareSheet("Buy", [buyCtx.draft]); return; }
  var sh = modalCtx && modalCtx.sh;
  if (sh && SHARE_TABS[sh] && appData[sh] && appData[sh][modalCtx.idx]) openShareSheet(sh, [appData[sh][modalCtx.idx]]);
}
function renderShareModal() {
  var sh = document.getElementById("shareSheet"); if (!sh) return;
  var cfg = SHARE_TABS[shareState.tab] || { title: "Поделиться", opts: [] };
  var cnt = shareState.items.length;
  var sub = cnt > 1 ? "Выбрано записей: " + cnt : "Выберите, что включить в сообщение";
  var optsHtml = cfg.opts.map(function(o) {
    var id = "shareOpt_" + o.k;
    return '<label class="share-opt" for="' + id + '"><input type="checkbox" id="' + id + '" ' + (shareState.opts[o.k] ? 'checked' : '') + ' onchange="shareToggle(\'' + o.k + '\',this.checked)" /><span class="share-opt-txt">' + esc(o.l) + '</span><span class="share-sw"></span></label>';
  }).join("");
  sh.innerHTML = '<div class="m-head"><h2>Поделиться</h2><button type="button" class="close-round" onclick="closeShareModal()" aria-label="Закрыть">' + X_SVG + '</button></div>' +
    '<div class="share-sub">' + esc(sub) + '</div>' +
    '<div class="share-opts">' + optsHtml + '</div>' +
    '<div class="m-foot share-foot"><button type="button" class="btn btn-sec" onclick="closeShareModal()">Отмена</button><button type="button" class="btn btn-pri" onclick="doShareNow()">Поделиться</button></div>';
}
function closeShareModal() {
  var ov = document.getElementById("shareOv"); if (ov) ov.classList.remove("show");
  var m = document.getElementById("mOv"), a = document.getElementById("askOv");
  if (!(m && m.classList.contains("show")) && !(a && a.classList.contains("show")) && typeof unlockBodyScroll === "function") unlockBodyScroll();
}
function shareToggle(k, on) { if (shareState.opts) shareState.opts[k] = !!on; }
function shareNormText(s) { return String(s == null ? "" : s).trim(); }
function shareBuildText() {
  var tab = shareState.tab, opts = shareState.opts || {}, items = shareState.items || [], out = [];
  function on(k) { return !!opts[k]; }
  if (tab === "All") {
    items.forEach(function(it) {
      var lines = [];
      var txt = shareNormText(it.ТекстДела);
      if (on("text") && txt) lines.push(txt);
      if (on("date")) { var d = parseRuDate(it.ДатаВыполнения); if (d) lines.push("Дата: " + fmtDate(it.ДатаВыполнения, true)); }
      if (on("emp") && shareNormText(it.Исполнитель)) lines.push("Исполнитель: " + shareNormText(it.Исполнитель));
      if (on("cat") && shareNormText(it.Категория)) lines.push("Категория: " + shareNormText(it.Категория));
      if (on("lists")) {
        var ls = linkedListsForTask(it.Идентификатор).map(listTitle);
        if (ls.length) lines.push("Списки: " + ls.join(", "));
      }
      if (lines.length) out.push(lines.join("\n"));
    });
  } else if (tab === "Notes") {
    items.forEach(function(it) { var txt = shareNormText(it.ТекстЗаписи); if (txt) out.push(txt); });
  } else if (tab === "Expenses") {
    items.forEach(function(doc) {
      var lines = [];
      if (on("date")) { var d = parseRuDate(doc.Дата); if (d) lines.push(fmtDate(doc.Дата, true)); }
      if (on("rows")) {
        var rows = doc.Расходы || [];
        if (rows.length) rows.forEach(function(r) {
          var parts = [];
          var type = shareNormText(r.ВидРасходаНаименование);
          var desc = shareNormText(r.Описание);
          if (type) parts.push(type);
          if (desc) parts.push(desc);
          parts.push(fmtMoney(round2(expNum(r.СуммаРасхода))));
          lines.push("• " + parts.join(" — "));
        });
        else {
          var content = shareNormText(expenseContentText(doc));
          if (content) lines.push("• " + content + " — " + fmtMoney(expenseTotal(doc)));
        }
      }
      if (lines.length) out.push(lines.join("\n"));
    });
  } else if (tab === "Buy") {
    items.forEach(function(list) {
      var lines = [];
      if (on("title")) lines.push(shareNormText(list.Название) || "Новый список");
      if (on("date") && list.Дата) lines.push("Дата: " + fmtDate(list.Дата));
      var sg = buySortedGroups(list);
      function itemLine(x) {
        var nm = shareNormText(x.Товар) || "Без названия";
        var q = Number(x.Количество) || 0;
        return "• " + nm + (q ? " — " + buyQtyText(x) : "");
      }
      if (on("items") && sg.groups.length) {
        sg.groups.forEach(function(g) { lines.push(g.place + ":"); g.items.forEach(function(rec) { lines.push(itemLine(rec.x)); }); });
      }
      if (on("done") && sg.bought.length) { lines.push("Выполненные:"); sg.bought.forEach(function(rec) { lines.push(itemLine(rec.x)); }); }
      if (on("canceled") && sg.canceled.length) { lines.push("Отменённые:"); sg.canceled.forEach(function(rec) { lines.push(itemLine(rec.x)); }); }
      if (lines.some(function(l) { return shareNormText(l); })) out.push(lines.join("\n"));
    });
  }
  return out.join("\n\n");
}
function shareFallbackCopy(text) {
  function showRes(ok) { showToast(ok ? "Текст скопирован — вставьте в сообщение" : "Не удалось открыть окно «Поделиться»"); }
  function legacyCopy() {
    try {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.left = "-9999px"; ta.style.top = "0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand("copy"); document.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function() { showRes(true); }, function() { showRes(legacyCopy()); });
  } else showRes(legacyCopy());
}
function doShareNow() {
  var text = shareBuildText();
  if (!shareNormText(text)) { showToast("Выберите данные для отправки"); return; }
  var cfg = SHARE_TABS[shareState.tab] || {};
  var payload = { title: cfg.shareTitle || "Мои дела", text: text };
  closeShareModal();
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      var p = navigator.share(payload);
      if (p && p.catch) p.catch(function(err) { if (err && err.name === "AbortError") return; shareFallbackCopy(text); });
      return;
    } catch (e) {}
  }
  shareFallbackCopy(text);
}
var SW_ICONS = {
  postpone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
  resched: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  cancel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  delNote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  toTask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  copyExp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
};
var SW_LABELS = { postpone: "Отложить", resched: "Перенести", cancel: "Отменить", done: "Выполнить", delNote: "Удалить", toTask: "В дела", approveVac: "Утвердить", cancelVac: "Отменить", copyExp: "Копировать", trash: "Удалить" };
SW_ICONS.approveVac = SW_ICONS.done; SW_ICONS.cancelVac = SW_ICONS.cancel;
function swBtn(act, idx, cls, edge, icoKey) {
  var lbl = SW_LABELS[icoKey] || "";
  return '<button type="button" class="sw-btn ' + cls + '"' + (edge ? ' data-edge="' + edge + '"' : '') + ' tabindex="-1" aria-label="' + lbl + '" title="' + lbl + '" onclick="execSwipe(\'' + act + '\',' + idx + ',event)"><span class="sw-circle">' + SW_ICONS[icoKey] + '</span></button>';
}
function wrapSwipe(innerHtml, tab, idx, isDone, isSel, extraCls) {
  var lAct = "", rAct = "";
  if (tab === "All") {
    if (String(extraCls || "").indexOf("today-swipe") !== -1) {
      lAct = swBtn("cancel", idx, "sw-red", "left", "cancel");
      rAct = swBtn("reschedToday", idx, "sw-blu", "right", "resched");
    } else {
      lAct = swBtn("resched", idx, "sw-blu", "", "resched") + swBtn("postpone", idx, "sw-amb", "left", "postpone");
      rAct = swBtn("done", idx, "sw-grn", "right", "done") + swBtn("cancel", idx, "sw-red", "", "cancel");
    }
  } else if (tab === "Notes") {
    lAct = swBtn("delNote", idx, "sw-red", "left", "delNote");
    rAct = swBtn("toTask", idx, "sw-blu", "right", "toTask");
  } else if (tab === "Vacations") {
    lAct = swBtn("cancelVac", idx, "sw-red", "left", "cancelVac");
    rAct = swBtn("approveVac", idx, "sw-grn", "right", "approveVac");
  } else if (tab === "Expenses") {
    lAct = swBtn("reschedExp", idx, "sw-amb", "left", "resched");
    rAct = swBtn("copyExp", idx, "sw-blu", "right", "copyExp");
  } else if (tab === "Buy") {
    lAct = swBtn("copyBuy", idx, "sw-blu", "", "copyExp") + swBtn("reschedBuy", idx, "sw-amb", "left", "resched");
    rAct = swBtn("buyDone", idx, "sw-grn", "right", "done") + swBtn("buyCancel", idx, "sw-red", "", "cancel");
  }
  var cls = "card " + (extraCls || "") + (isDone ? " done" : "") + (isSel ? " selected" : "");
  var uid = (appData[tab] && appData[tab][idx] && appData[tab][idx].Идентификатор) || (tab + "_" + idx);
  return '<div class="sw-wrap' + (String(extraCls || "").indexOf("today-swipe") !== -1 ? " today-swipe" : "") + '" data-tab="' + tab + '" data-idx="' + idx + '" data-uid="' + esc(uid) + '"><div class="sw-actions sw-left">' + rAct + '</div><div class="sw-actions sw-right">' + lAct + '</div><div class="' + cls + '">' + innerHtml + '</div></div>';
}
function isOnLeaveOrSoon(emp) {
  var name = String(emp || "").trim(); if (!name) return false;
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var hit = false;
  (appData.Vacations || []).forEach(function(v) {
    if (hit || !v || v.Удалена || v.Статус === "Отменен") return;
    if (String(v.Сотрудник || "").trim() !== name) return;
    var ds = parseRuDate(v.ДатаНачала) || parseRuDate(v.Дата), de = parseRuDate(v.ДатаОкончания) || ds;
    if (!ds) return;
    var s0 = new Date(ds.getFullYear(), ds.getMonth(), ds.getDate()).getTime();
    var e0 = de ? new Date(de.getFullYear(), de.getMonth(), de.getDate()).getTime() : s0;
    if (s0 <= t0 && e0 >= t0) hit = true;
    else if (s0 > t0 && s0 - t0 <= 30 * 86400000) hit = true;
  });
  return hit;
}
function cardTask(it) {
  var done = it.СтатусДела === "Выполнено" || it.СтатусДела === "Отменено";
  var away = isOnLeaveOrSoon(it.Исполнитель);
  var pCls = it.Приоритет === "Высокий" ? "prio-high" : it.Приоритет === "Низкий" ? "prio-low" : "prio-mid";
  var p = '<span class="pill c-red">' + fmtDate(it.ДатаВыполнения, true) + '</span>';
  if (it.Категория) p += '<span class="pill c-amb">' + esc(it.Категория) + '</span>';
  var llists = linkedListsForTask(it.Идентификатор);
  if (llists.length) {
    llists.forEach(function(l) {
      var lid = String(l.Идентификатор || "");
      p += '<button type="button" class="pill c-blu wrap link-pill" onclick="openLinkedBuyListById(\'' + esc(lid) + '\',event)" title="Открыть список">📋 ' + esc(listTitle(l)) + '</button>';
    });
  }
  if (it.Напоминание) p += reminderPillHtml("All", String(it.Идентификатор || ""));
  var dot = it.СтатусДела === "В работе" ? '<span class="prio-dot"></span>' : "";
  return wrapSwipe(dot + '<div class="card-top"><div class="card-title">' + linkify(it.ТекстДела || "Без названия") + '</div></div><div class="pills">' + p + '</div>', "All", it._i, done, selectedSet.has(it._i), pCls + (away ? " away-card" : ""));
}
function cardNote(it) {
  var dtPill = '<div class="pills"><span class="pill c-gry">' + fmtDate(it.Период, true) + '</span></div>';
  return wrapSwipe('<div class="note-txt">' + linkify(it.ТекстЗаписи || "") + '</div>' + dtPill, "Notes", it._i, false, selectedSet.has(it._i), "");
}
function vacUrgencyClass(it) {
  if (!it || it.Статус === "Отменен") return "";
  var d = parseRuDate(it.ДатаНачала); if (!d) return "";
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  var days = Math.round((d0 - t0) / 86400000);
  if (days <= 14) return "vac-urg-red";
  if (days <= 28) return "vac-urg-yellow";
  if (days <= 56) return "vac-urg-green";
  return "";
}
function cardVac(it) {
  var cm = it.Комментарий ? '<div style="font-size:13.5px;color:var(--muted)">' + linkify(it.Комментарий) + '</div>' : '';
  var urg = vacUrgencyClass(it);
  return wrapSwipe('<div class="card-top"><div class="card-title">' + esc(it.Сотрудник || "Без сотрудника") + '</div></div>' + cm + '<div class="pills"><span class="pill c-red">' + fmtDate(it.ДатаНачала) + '</span><span class="pill c-red">' + fmtDate(it.ДатаОкончания) + '</span><span class="pill c-blu">' + (it.КоличествоДней || 0) + ' дн.</span></div>', "Vacations", it._i, it.Статус === "Отменен", selectedSet.has(it._i), urg);
}
/* ---------- Расходы ---------- */
var PLUS_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
var expFutureCollapsed = false, expPastCollapsed = false, expGeneralCollapsed = true;
var expCtx = { mode: null, rowIdx: -1, rowIsNew: false, rowDraft: null, isCopy: false };
var expDraft = null, expDraftIdx = -1, expDraftIsNew = false, expRowSel = new Set();
var expRowPending = {};
function expMoney(n) {
  var v = round2(Number(n) || 0), neg = v < 0; v = Math.abs(v);
  var intPart = Math.floor(v + 1e-9), frac = Math.round((v - intPart) * 100), s = String(intPart), groups = [];
  while (s.length > 3) { groups.unshift(s.slice(-3)); s = s.slice(0, -3); }
  if (groups.length) s = s + " " + groups.join(" ");
  if (frac > 0) s += "," + pad2(frac);
  return (neg ? "−" : "") + s + " ₽";
}
function fmtMoney(n) { return expMoney(n); }
function fmtAmountPlain(n) { var v = round2(Number(n) || 0); if (Math.abs(v - Math.round(v)) < 0.004) return String(Math.round(v)); return String(v).replace(".", ","); }
function fmtDateShortDM(s) { var d = parseRuDate(s); if (!d) return "—"; return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + (d.getFullYear() !== getTZNow().getFullYear() ? "." + String(d.getFullYear()).slice(-2) : ""); }
function fmtDateWithWeekday(s) {
  var d = parseRuDate(s); if (!d) return "Без даты";
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  var diff = Math.round((d0 - t0) / 86400000);
  return (diff === 0 ? "Сегодня, " : diff === 1 ? "Завтра, " : diff === -1 ? "Вчера, " : "") + d.getDate() + " " + MONTHS_RU[d.getMonth()] + (d.getFullYear() !== now.getFullYear() ? " " + d.getFullYear() : "") + " (" + DAYS_RU[d.getDay()].toLowerCase() + ")";
}
function expDocTypeNames(doc) {
  var seen = {}, names = [];
  (doc.Расходы || []).forEach(function(r) { var n = String(r.ВидРасходаНаименование || "").trim(); if (n && !seen[n.toLowerCase()]) { seen[n.toLowerCase()] = 1; names.push(n); } });
  return names.join(", ");
}
function expDocSearchText(doc) {
  var parts = [doc.Содержание || ""];
  (doc.Расходы || []).forEach(function(r) { parts.push(r.ВидРасходаНаименование || "", r.Описание || ""); });
  return parts.join(" ");
}
function expenseContentText(doc) {
  var names = expDocTypeNames(doc);
  if (names) return names;
  var c = String(doc.Содержание || "").trim();
  if (c) return c;
  var descs = [];
  (doc.Расходы || []).forEach(function(r) {
    var dsc = String(r.Описание || "").trim();
    if (dsc && descs.indexOf(dsc) === -1) descs.push(dsc);
  });
  return descs.length ? descs.join(", ") : "Без содержания";
}
function expenseTotal(doc) {
  var rows = doc.Расходы || [];
  if (rows.length) return sumExpenseRows(rows);
  var v = doc.Сумма;
  if (v === undefined || v === null || v === "") return 0;
  return round2(expNum(v));
}
function cardExp(it, dailyTotals, hideTodayWord) {
  var total = expenseTotal(it), content = expenseContentText(it), rows = it.Расходы || [];
  var dd = parseRuDate(it.Дата), dk = dd ? toInD(dd) : "nodate";
  var dayTotal = dailyTotals && dailyTotals[dk] !== undefined ? dailyTotals[dk] : total;
  var lvl = dayTotal <= 5000 ? "exp-lvl-green" : dayTotal <= 10000 ? "exp-lvl-yellow" : "exp-lvl-red";
  if (dayTotal > 20000) lvl += " exp-lvl-over";
  var dateTxt = fmtDateWithWeekday(it.Дата);
  if (hideTodayWord) dateTxt = dateTxt.replace(/^Сегодня,\s*/i, "");
  var html = '<div class="exp-card-main"><div class="exp-card-info"><div class="exp-card-title">' + esc(content) + '</div><div class="exp-card-meta"><span class="exp-date-pill">' + CAL_SVG + '<span>' + esc(dateTxt) + '</span></span></div></div><div class="exp-card-right"><div class="exp-card-amount">' + esc(fmtMoney(total)) + '</div></div></div>';
  return wrapSwipe(html, "Expenses", it._i, false, selectedSet.has(it._i), "exp-item " + lvl);
}
var MONTHS_NOM_RU = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
function renderExpenseStacks(items, keyPrefix, dailyTotals, hideTodayWord) {
  var map = {}, order = [];
  (items || []).forEach(function(it) {
    var d = parseRuDate(it.Дата);
    var dk = d ? toInD(d) : "nodate";
    if (!map[dk]) { map[dk] = []; order.push(dk); }
    map[dk].push(it);
  });
  return order.map(function(dk) {
    var arr = map[dk], sum = 0;
    arr.forEach(function(it) { sum += expenseTotal(it); });
    var itemsHtml = arr.map(function(it) { return cardExp(it, dailyTotals, hideTodayWord); });
    return cardStackHtml(keyPrefix + "|" + dk, dk, arr.length, itemsHtml, "exp-stack", fmtMoney(round2(sum)));
  }).join("");
}
function renderExpensesList(list) {
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var today = [], future = [], past = [];
  list.forEach(function(it) {
    var d = parseRuDate(it.Дата);
    if (!d) { past.push(it); return; }
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (d0 === t0) today.push(it); else if (d0 > t0) future.push(it); else past.push(it);
  });
  var todayDateTxt = fmtDateWithWeekday(fmtRuDT(now)).replace(/^Сегодня,\s*/i, "");
  var dailyTotals = {};
  (appData.Expenses || []).forEach(function(it) {
    if (it.Удалена) return;
    var dd = parseRuDate(it.Дата), k = dd ? toInD(dd) : "nodate";
    dailyTotals[k] = round2((dailyTotals[k] || 0) + expenseTotal(it));
  });
  function periodSumText(total) { return fmtMoney(total || 0); }
  var html = '<section class="exp-today' + (today.length ? '' : ' exp-today-emptybar') + '"><div class="exp-today-head"><div class="exp-today-head-l"><div class="exp-today-title">Сегодня <span class="exp-rows-cnt">' + today.length + '</span></div></div><div class="exp-today-head-r">' + '<div class="exp-today-date exp-today-date-r">' + esc(todayDateTxt) + '</div>' + (today.length ? '' : '<button type="button" class="exp-today-add" onclick="openCreateExpense(true)" title="Добавить расход на сегодня" aria-label="Добавить расход на сегодня">' + PLUS_SVG + '</button>') + '</div></div>';
  if (today.length) html += '<div class="grid exp-today-grid">' + renderExpenseStacks(today, "Exp|today", dailyTotals, true) + '</div>';
  html += '</section>';
  function renderPeriodGroups(items, extraItems) {
    if (!items.length) return "";
    var order = [], groups = {};
    items.forEach(function(it) {
      var d = parseRuDate(it.Дата), yk = d ? String(d.getFullYear()) : "nodate", mk = d ? String(d.getMonth()) : "nodate";
      if (!groups[yk]) { groups[yk] = { year: d ? d.getFullYear() : null, mOrder: [], months: {} }; order.push(yk); }
      if (!groups[yk].months[mk]) { groups[yk].months[mk] = { month: d ? d.getMonth() : -1, items: [] }; groups[yk].mOrder.push(mk); }
      groups[yk].months[mk].items.push(it);
    });
    var monthGroupTotals = {}, yearGroupTotals = {};
    items.concat(extraItems || []).forEach(function(it) {
      var d = parseRuDate(it.Дата), s = expenseTotal(it);
      if (!d) {
        yearGroupTotals.nodate = round2((yearGroupTotals.nodate || 0) + s);
        monthGroupTotals.nodate = round2((monthGroupTotals.nodate || 0) + s);
        return;
      }
      var y = d.getFullYear(), ym = y + "-" + pad2(d.getMonth() + 1);
      yearGroupTotals[y] = round2((yearGroupTotals[y] || 0) + s);
      monthGroupTotals[ym] = round2((monthGroupTotals[ym] || 0) + s);
    });
    return order.map(function(yk) {
      var yg = groups[yk];
      var yKeyNum = yg.year !== null ? String(yg.year) : "nodate";
      var yTotal = yg.year !== null ? (yearGroupTotals[yg.year] || 0) : (yearGroupTotals.nodate || 0);
      var yTitle = yg.year !== null ? (yg.year + " год") : "Без даты";
      var yKey = "epy:" + yKeyNum, yCol = collapsedGroups.has(yKey);
      var ySumTxt = periodSumText(yTotal);
      var out = '<div class="exp-period-group exp-period-year-grp"><div class="exp-period-row year' + (yCol ? " collapsed" : "") + '" onclick="toggleExpPeriod(\'' + yKey + '\',this)"><span class="exp-period-title">' + esc(yTitle) + '</span><span class="exp-period-sum">' + esc(ySumTxt) + '</span></div><div class="grp-body ' + (yCol ? "collapsed" : "") + '"><div class="grp-body-in">';
      out += yg.mOrder.map(function(mk) {
        var mg = yg.months[mk];
        var mTitle = mg.month >= 0 ? MONTHS_NOM_RU[mg.month] : "Без месяца";
        var ym = mg.month >= 0 ? (yg.year + "-" + pad2(mg.month + 1)) : "nodate";
        var mTotal = mg.month >= 0 ? (monthGroupTotals[ym] || 0) : (monthGroupTotals.nodate || 0);
        var mKey = "epm:" + ym, mCol = collapsedGroups.has(mKey);
        var mSumTxt = periodSumText(mTotal);
        var expStackPrefix = "Exp|" + (yg.year !== null ? yg.year : "nodate") + "-" + (mg.month >= 0 ? pad2(mg.month + 1) : "00");
        return '<div class="exp-period-month-grp"><div class="exp-period-row month' + (mCol ? " collapsed" : "") + '" onclick="toggleExpPeriod(\'' + mKey + '\',this)"><span class="exp-period-title">' + esc(mTitle) + '</span><span class="exp-period-sum">' + esc(mSumTxt) + '</span></div><div class="grp-body ' + (mCol ? "collapsed" : "") + '"><div class="grp-body-in"><div class="grid">' + renderExpenseStacks(mg.items, expStackPrefix, dailyTotals, false) + '</div></div></div></div>';
      }).join("");
      return out + '</div></div></div>';
    }).join("");
  }
  function expGroupHtml(cls, title, items, collapsed, toggleFn, extraTotals) {
    var secSum = 0; items.forEach(function(x) { secSum += expenseTotal(x); });
    return '<section class="exp-group ' + cls + (collapsed ? ' collapsed' : '') + '"><div class="grp-date-wrap"><div class="grp-date exp-group-date ' + cls + '-date ' + (collapsed ? "collapsed" : "") + '" onclick="' + toggleFn + '()"><span class="grp-date-title">' + title + '</span><span class="exp-group-count">' + items.length + '</span><span class="exp-group-sum">' + esc(fmtMoney(round2(secSum))) + '</span></div><div class="grp-body ' + (collapsed ? "collapsed" : "") + '"><div class="grp-body-in">' + renderPeriodGroups(items, extraTotals) + '</div></div></div></section>';
  }
  if (future.length) html += expGroupHtml("exp-future", "Будущие расходы", future, expFutureCollapsed, "toggleExpFuture");
  if (past.length) html += expGroupHtml("exp-past", "Прошлые расходы", past, expPastCollapsed, "toggleExpPast", today);
  return html;
}
function toggleExpSection(sel, collapsed) {
  var s = document.querySelector(sel); if (!s) return;
  s.classList.toggle("collapsed", collapsed);
  var h = s.querySelector(".exp-group-date"), b = s.querySelector(".grp-body");
  if (h) h.classList.toggle("collapsed", collapsed);
  if (b) b.classList.toggle("collapsed", collapsed);
}
function toggleExpPeriod(key, hdrEl) {
  if (collapsedGroups.has(key)) collapsedGroups.delete(key); else collapsedGroups.add(key);
  if (hdrEl && hdrEl.nextElementSibling && hdrEl.nextElementSibling.classList.contains("grp-body")) {
    hdrEl.classList.toggle("collapsed");
    hdrEl.nextElementSibling.classList.toggle("collapsed");
  } else renderCurrentTab();
}
function toggleExpFuture() {
  expFutureCollapsed = !expFutureCollapsed;
  toggleExpSection(".exp-future", expFutureCollapsed);
}
function toggleExpPast() {
  expPastCollapsed = !expPastCollapsed;
  toggleExpSection(".exp-past", expPastCollapsed);
}
function toggleExpGeneral() {
  expGeneralCollapsed = !expGeneralCollapsed;
  toggleExpSection(".exp-general", expGeneralCollapsed);
}
function deepCloneExp(o) { return JSON.parse(JSON.stringify(o || {})); }
function recalcExpenseDraftTotal(doc) { if (!doc) return 0; doc.Сумма = sumExpenseRows(doc.Расходы || []); return doc.Сумма; }
function findExpenseTypeId(name) {
  var t = String(name || "").trim().toLowerCase(); if (!t) return "";
  var docs = (appData.Expenses || []).concat(expDraft ? [expDraft] : []);
  for (var i = 0; i < docs.length; i++) {
    var rows = docs[i].Расходы || [];
    for (var j = 0; j < rows.length; j++) {
      if (String(rows[j].ВидРасходаНаименование || "").trim().toLowerCase() === t && rows[j].ВидРасхода) return rows[j].ВидРасхода;
    }
  }
  return "";
}
function makeEmptyExpenseDoc(dateStr) { return { Идентификатор: genUUID(), Дата: dateStr || fmtRuDT(getTZNow()), Номер: "", Сумма: 0, Содержание: "", Расходы: [] }; }
function openExpenseDocDraft(draft, isNewFlag, idx, isCopy) {
  clearExpRowPending(false);
  closeAllSwipes(); closeAllExpRowSwipes();
  expDraft = draft; expDraftIsNew = !!isNewFlag; expDraftIdx = typeof idx === "number" ? idx : -1;
  if (expDraft) expDraft.Содержание = expDocTypeNames(expDraft);
  expCtx.mode = "doc"; expCtx.rowIdx = -1; expCtx.rowIsNew = false; expCtx.rowDraft = null; expCtx.isCopy = !!isCopy;
  expRowSel.clear(); cardDirty = false;
  modalCtx = { sh: "Expenses", idx: expDraftIdx, isNew: expDraftIsNew };
  var m = document.getElementById("mSheet"); m.classList.remove("list-modal", "exp-row-modal"); m.classList.add("form-modal", "exp-doc-modal");
  document.body.classList.add("form-open");
  renderExpenseDocModal();
  openModalSheet();
}
function openCreateExpense(todayOnly) {
  var now = getTZNow();
  var dateStr = todayOnly === false ? fmtRuDT(now) : fromInD(toInD(now));
  openExpenseDocDraft(makeEmptyExpenseDoc(dateStr), true, -1, false);
}
function openExpenseDoc(idx) {
  if (!appData.Expenses || !appData.Expenses[idx]) return;
  openExpenseDocDraft(deepCloneExp(appData.Expenses[idx]), false, idx, false);
}
function copyExpenseDoc(idx) {
  var src = appData.Expenses && appData.Expenses[idx]; if (!src) return;
  var cp = deepCloneExp(src);
  cp.Идентификатор = genUUID(); cp.Номер = "";
  (cp.Расходы || []).forEach(function(r) { r.Идентификатор = genUUID(); });
  recalcExpenseDraftTotal(cp);
  openExpenseDocDraft(cp, true, -1, true);
}
function copyExpenseDocs(targets) {
  targets = (targets || []).slice(); if (!targets.length) return;
  if (targets.length === 1) { copyExpenseDoc(targets[0]); return; }
  var copies = [];
  targets.forEach(function(i) {
    var src = appData.Expenses && appData.Expenses[i]; if (!src) return;
    var cp = deepCloneExp(src);
    cp.Идентификатор = genUUID(); cp.Номер = "";
    (cp.Расходы || []).forEach(function(r) { r.Идентификатор = genUUID(); });
    recalcExpenseDraftTotal(cp);
    copies.push(cp);
  });
  if (!copies.length) return;
  copies.forEach(function(cp) { appData.Expenses.unshift(cp); queueSheetUpsert("Expenses", cp); });
  saveSt(); clearSelection(); closeAllSwipes();
  animateListChange(function() { if (currentTab === "Expenses") renderCurrentTab(); });
  showToast("Скопировано (" + copies.length + ")");
}
function swipeTargetsFor(idx, srcWrap) {
  if (selectedSet.size) return Array.from(selectedSet);
  var sourceTab = srcWrap && srcWrap.dataset && srcWrap.dataset.tab ? srcWrap.dataset.tab : (currentTab === "Today" ? (document.querySelector('.sw-wrap[data-tab="All"][data-idx="' + idx + '"]') ? "All" : "Buy") : currentTab);
  var w = srcWrap || document.querySelector('.sw-wrap[data-tab="' + sourceTab + '"][data-idx="' + idx + '"]');
  var st = w && w.closest ? w.closest(".card-stack.collapsed") : null;
  if (st) {
    var arr = [];
    st.querySelectorAll(".sw-wrap").forEach(function(x) { var i = Number(x.dataset.idx); if (!isNaN(i)) arr.push(i); });
    if (arr.length > 1) return arr;
  }
  return [idx];
}
function discardExpenseDoc() {
  clearExpRowPending(false);
  expDraft = null; expRowSel.clear(); expCtx.mode = null; expCtx.rowDraft = null; cardDirty = false;
  closeModal(true);
}
function deleteExpenseCard() {
  if (!expDraft || expDraftIsNew) return;
  var ov = document.getElementById("askOv"), sh = document.getElementById("askSheet");
  if (!ov || !sh) return;
  sh.innerHTML = '<div class="m-head"><h2>Удалить карточку расхода?</h2></div>' +
    '<p class="ask-txt">Карточка расхода и все её строки будут сохранены в листе Deleted.</p>' +
    '<div class="ask-btns"><button type="button" class="btn btn-del" onclick="resolveDeleteExpenseCard()">Удалить</button>' +
    '<button type="button" class="btn btn-sec" onclick="closeAsk()">Отмена</button></div>';
  ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show");
}
function resolveDeleteExpenseCard() {
  closeAsk();
  performDeleteExpenseCard();
}
function performDeleteExpenseCard() {
  if (!expDraft || expDraftIsNew) return;
  clearExpRowPending(false);
  syncExpDocFields();
  var snap = JSON.parse(JSON.stringify(expDraft));
  if (!snap.Идентификатор) snap.Идентификатор = genUUID();
  snap.Расходы = Array.isArray(snap.Расходы) ? snap.Расходы : [];
  snap.Расходы.forEach(function(r) {
    if (!r.Идентификатор) r.Идентификатор = genUUID();
    r.ВидРасходаНаименование = String(r.ВидРасходаНаименование || "").trim();
    r.СуммаРасхода = round2(expNum(r.СуммаРасхода));
    r.Описание = String(r.Описание || "").trim();
  });
  snap.Содержание = expDocTypeNames(snap);
  snap.Сумма = sumExpenseRows(snap.Расходы);
  var arr = appData.Expenses || [];
  for (var i = arr.length - 1; i >= 0; i--) if (arr[i] && arr[i].Идентификатор === snap.Идентификатор) arr.splice(i, 1);
  saveSt();
  queueSheetDelete("Expenses", snap);
  expDraft = null; expRowSel.clear(); expCtx.mode = null; expCtx.rowDraft = null; expCtx.isCopy = false; cardDirty = false; expDraftIsNew = false;
  closeModal(true);
  animateListChange(function() { if (currentTab === "Expenses") renderCurrentTab(); });
  showToast("Удалено");
}
function syncExpDocFields() {
  if (!expDraft) return;
  var d = document.getElementById("e_d"); if (d && d.value) expDraft.Дата = fromInD(d.value);
  var n = document.getElementById("e_num"); if (n) expDraft.Номер = n.value.trim();
  expDraft.Содержание = expDocTypeNames(expDraft);
  var c = document.getElementById("e_content"); if (c) c.value = expDraft.Содержание;
}
function onExpDocDateChange(val) {
  if (!expDraft) return;
  var old = expDraft.Дата;
  syncExpDocFields();
  var nd = val ? fromInD(val) : expDraft.Дата;
  expDraft.Дата = nd;
  if (nd !== old) (expDraft.Расходы || []).forEach(function(r) { r.ДатаФактическаяОплаты = nd; r.ДатаПлановаяОплаты = nd; });
  cardDirty = true;
  renderExpenseDocModal();
}
function expRowPendingInnerHtml(rec, id) {
  var elapsed = Math.max(0, Date.now() - rec.startedAt);
  var num = Math.max(0, Math.ceil((3000 - elapsed) / 1000));
  var delay = Math.min(3000, elapsed);
  return '<div class="exp-row exp-row-delete-result"><div class="sw-result-txt err">Удалено</div><button type="button" class="sw-undo" onclick="undoExpRowDelete(\'' + esc(id) + '\',event)" title="Отменить действие" aria-label="Отменить действие в течение 3 секунд" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()"><svg class="sw-undo-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="sw-undo-track" cx="20" cy="20" r="17"/><circle class="sw-undo-prog" cx="20" cy="20" r="17" style="animation-delay:-' + delay + 'ms"/></svg><span class="sw-undo-num">' + num + '</span></button></div>';
}
function findExpRowPendingWrap(id) {
  var wraps = document.querySelectorAll("#expRowsList .exp-row-wrap[data-erow-id]");
  for (var i = 0; i < wraps.length; i++) if (wraps[i].getAttribute("data-erow-id") === id) return wraps[i];
  return null;
}
function paintExpRowPending(id, fresh) {
  var rec = expRowPending[id]; if (!rec) return;
  var wrap = findExpRowPendingWrap(id); if (!wrap) return;
  wrap.classList.add("exp-row-pending-wrap");
  wrap.classList.remove("sw-open-l", "sw-open-r");
  wrap.innerHTML = expRowPendingInnerHtml(rec, id);
}
function startExpRowDelete(idxs) {
  if (!expDraft) return;
  syncExpDocFields();
  closeAllExpRowSwipes();
  var arr = expDraft.Расходы || (expDraft.Расходы = []);
  var started = false;
  (idxs || []).slice().sort(function(a, b) { return a - b; }).forEach(function(i) {
    var row = arr[i]; if (!row) return;
    if (!row.Идентификатор) row.Идентификатор = genUUID();
    var id = String(row.Идентификатор);
    if (expRowPending[id]) return;
    var rec = { id: id, startedAt: Date.now(), timer: null, tick: null };
    expRowPending[id] = rec;
    paintExpRowPending(id, true);
    rec.tick = setInterval(function() {
      if (!expRowPending[id]) return;
      var wrap = findExpRowPendingWrap(id); if (!wrap) return;
      var num = wrap.querySelector(".sw-undo-num");
      if (num) num.textContent = String(Math.max(0, Math.ceil((3000 - (Date.now() - rec.startedAt)) / 1000)));
    }, 200);
    rec.timer = setTimeout(function() { commitExpRowPending(id); }, 3000);
    started = true;
  });
  if (started) {
    cardDirty = true;
    expRowSel.clear();
    refreshExpRowSelectionUI();
  }
}
function commitExpRowPending(id) {
  var rec = expRowPending[id]; if (!rec) return;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  delete expRowPending[id];
  if (!expDraft) return;
  var arr = expDraft.Расходы || [];
  for (var i = arr.length - 1; i >= 0; i--) {
    if (String(arr[i].Идентификатор || "") === String(id)) arr.splice(i, 1);
  }
  recalcExpenseDraftTotal(expDraft);
  expDraft.Содержание = expDocTypeNames(expDraft);
  cardDirty = true;
  if (expCtx.mode === "doc") renderExpenseDocModal();
}
function undoExpRowDelete(id, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var rec = expRowPending[id]; if (!rec) return;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  delete expRowPending[id];
  cardDirty = true;
  if (expCtx.mode === "doc") renderExpenseDocModal();
}
function clearExpRowPending(commit) {
  var ids = Object.keys(expRowPending || {});
  ids.forEach(function(id) {
    var rec = expRowPending[id];
    if (rec) { clearTimeout(rec.timer); clearInterval(rec.tick); }
    delete expRowPending[id];
  });
  if (commit && expDraft) {
    var arr = expDraft.Расходы || [];
    for (var i = arr.length - 1; i >= 0; i--) {
      if (ids.indexOf(String(arr[i].Идентификатор || "")) >= 0) arr.splice(i, 1);
    }
    recalcExpenseDraftTotal(expDraft);
    expDraft.Содержание = expDocTypeNames(expDraft);
  }
  return ids.length;
}
function expRowHtml(row, idx, rowDate) {
  var rid = String(row.Идентификатор || "");
  if (rid && expRowPending[rid]) {
    return '<div class="exp-row-wrap exp-row-pending-wrap" data-erow="' + idx + '" data-erow-id="' + esc(rid) + '">' + expRowPendingInnerHtml(expRowPending[rid], rid) + '</div>';
  }
  var selected = expRowSel.has(idx);
  var typeRaw = String(row.ВидРасходаНаименование || "").trim();
  var desc = String(row.Описание || "").trim();
  var typeTitle = typeRaw || desc || "Без вида";
  var showDesc = desc && typeRaw ? '<div class="exp-row-desc">' + esc(desc) + '</div>' : '';
  var sum = fmtMoney(expNum(row.СуммаРасхода));
  return '<div class="exp-row-wrap" data-erow="' + idx + '" data-erow-id="' + esc(rid) + '"><div class="exp-row-actions row-left"><button type="button" class="exp-row-btn copy" title="Копировать строку" aria-label="Копировать строку" onclick="execExpRowCopy(' + idx + ',event)"><span>' + SW_ICONS.copyExp + '</span></button></div><div class="exp-row-actions row-right"><button type="button" class="exp-row-btn del" title="Удалить строку" aria-label="Удалить строку" onclick="execExpRowDelete(' + idx + ',event)"><span>' + SW_ICONS.trash + '</span></button></div><div class="exp-row' + (selected ? ' selected' : '') + '" data-erow-idx="' + idx + '"><div class="exp-row-main"><div class="exp-row-type">' + esc(typeTitle) + '</div><div class="exp-row-sum">' + esc(sum) + '</div></div>' + showDesc + '</div></div>';
}
function renderExpenseRowsHtml() {
  var srcRows = (expDraft && expDraft.Расходы) ? expDraft.Расходы : [];
  var rows = srcRows.map(function(r, i) {
    if (!r.Идентификатор) r.Идентификатор = genUUID();
    return { r: r, i: i };
  });
  rows.sort(function(a, b) {
    var d = (expNum(b.r.СуммаРасхода) || 0) - (expNum(a.r.СуммаРасхода) || 0);
    if (d !== 0) return d;
    return String(a.r.ВидРасходаНаименование || "").localeCompare(String(b.r.ВидРасходаНаименование || ""), "ru");
  });
  if (!rows.length) return "";
  return rows.map(function(x) { return expRowHtml(x.r, x.i, expDraft.Дата); }).join("");
}
function renderExpenseDocModal() {
  if (!expDraft) return;
  var m = document.getElementById("mSheet"); if (!m) return;
  m.classList.remove("list-modal", "exp-row-modal"); m.classList.add("form-modal", "exp-doc-modal");
  document.body.classList.add("form-open");
  expDraft.Содержание = expDocTypeNames(expDraft);
  var rowsCount = (expDraft.Расходы || []).length, total = expenseTotal(expDraft);
  var title = expDraftIsNew ? (expCtx.isCopy ? "Копия расхода" : "Новый расход") : "Расход";
  var advIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="16" x2="20" y2="16"/></svg>';
  var advBtn = '<button type="button" class="close-round adv-toggle" title="Дополнительно" aria-label="Дополнительно" aria-expanded="false" onclick="toggleAdvPanel()">' + advIco + '</button>';
  var selBtn = '<button type="button" class="icon-btn sel-clear" id="expRowSelBtn" onclick="clearExpRowSel()" title="Снять выделение" aria-label="Снять выделение">' + SW_ICONS.done + '<span class="q-cnt-badge" id="expRowSelCnt"></span></button>';
  var delBtn = expDraftIsNew ? "" : '<button type="button" class="close-round del-round" title="Удалить карточку" aria-label="Удалить карточку" onclick="deleteExpenseCard()">' + SW_ICONS.trash + '</button>';
  var summary = '';
  m.innerHTML = '<div class="m-head"><h2>' + title + '</h2><div class="m-head-acts">' + selBtn + delBtn + shareCardHtml() + advBtn + '<button type="button" class="close-round" title="Закрыть" onclick="attemptCloseModal()">' + X_SVG + '</button></div></div>' +
    '<div class="form-card exp-doc-card">' + summary +
      '<div class="exp-doc-fixed">' +
        '<div class="exp-doc-total"><div class="exp-doc-total-sum" id="expDocTotal">' + esc(fmtMoney(total)) + '</div><input type="date" class="fc exp-doc-date" id="e_d" value="' + toInD(expDraft.Дата) + '" onchange="onExpDocDateChange(this.value)" aria-label="Дата расхода" /></div>' +
        '<div class="exp-rows-head"><div class="exp-rows-title">Строки расхода <span class="exp-rows-cnt" id="expDocRowsCnt">' + rowsCount + '</span></div><button type="button" class="btn btn-pri exp-add-row-plus" onclick="openExpenseRowModal(-1,true)" title="Добавить строку" aria-label="Добавить строку">+</button></div>' +
      '</div>' +
      '<div class="exp-doc-scroll ta-wrap" id="expDocScrollWrap">' +
        '<div class="exp-rows-scroll" id="expRowsScroll">' +
          '<div class="exp-rows-list" id="expRowsList">' + renderExpenseRowsHtml() + '</div>' +
        '</div>' +
        '<div class="exp-rows-fade top" aria-hidden="true"></div><div class="exp-rows-fade bottom" aria-hidden="true"></div>' +
      '</div>' +
      '<div class="adv-panel" id="advPanel">' +
        '<div class="adv-head"><h3>Дополнительно</h3><button type="button" class="close-round" onclick="toggleAdvPanel(false)">' + X_SVG + '</button></div>' +
        '<div class="adv-body">' +
          '<div class="fg"><label>Номер</label><input type="text" class="fc" id="e_num" value="' + esc(expDraft.Номер || "") + '" placeholder="Необязательно" oninput="cardDirty=true;expDraft.Номер=this.value;refreshFormSummary()" /></div>' +
          '<div class="fg"><label>Содержание</label><textarea class="fc exp-doc-content" id="e_content" readonly placeholder="Формируется автоматически по видам расходов">' + esc(expDraft.Содержание || "") + '</textarea></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveExpenseDoc()">' + (expDraftIsNew ? "Создать" : "Сохранить") + '</button></div>';
  updateExpRowSelBar(); bindExpRows(); refreshFormSummary(); resizeExpDocContent();
  bindExpRowsScroll();
  if (document.getElementById("advPanel") && document.getElementById("advPanel").classList.contains("open")) positionAdvPanel();
}
function resizeExpDocContent() {
  var c = document.getElementById("e_content"); if (!c) return;
  c.style.height = "auto";
  c.style.height = Math.max(66, c.scrollHeight + 2) + "px";
}
function updateExpRowsFades() {
  var sc = document.getElementById("expRowsScroll"), wrap = document.getElementById("expDocScrollWrap");
  if (!sc || !wrap) return;
  var max = sc.scrollHeight - sc.clientHeight;
  wrap.classList.toggle("fade-top", max > 2 && sc.scrollTop > 2);
  wrap.classList.toggle("fade-bottom", max > 2 && sc.scrollTop < max - 2);
}
function bindExpRowsScroll() {
  var sc = document.getElementById("expRowsScroll"); if (!sc) return;
  sc.onscroll = updateExpRowsFades;
  updateExpRowsFades();
  requestAnimationFrame(updateExpRowsFades);
  setTimeout(updateExpRowsFades, 60);
}
function saveExpenseDoc() {
  if (!expDraft) return;
  syncExpDocFields();
  clearExpRowPending(true);
  var doc = expDraft;
  if (!doc.Идентификатор) doc.Идентификатор = genUUID();
  if (!doc.Дата) doc.Дата = fmtRuDT(getTZNow());
  doc.Номер = String(doc.Номер || "").trim();
  doc.Расходы = Array.isArray(doc.Расходы) ? doc.Расходы : [];
  doc.Расходы.forEach(function(r) {
    if (!r.Идентификатор) r.Идентификатор = genUUID();
    r.ВидРасходаНаименование = String(r.ВидРасходаНаименование || "").trim();
    if (!r.ВидРасходаНаименование) r.ВидРасхода = "";
    else if (!r.ВидРасхода) r.ВидРасхода = findExpenseTypeId(r.ВидРасходаНаименование) || genUUID();
    r.СуммаРасхода = round2(expNum(r.СуммаРасхода));
    r.ДатаФактическаяОплаты = doc.Дата; r.ДатаПлановаяОплаты = doc.Дата;
    r.Описание = String(r.Описание || "").trim();
  });
  doc.Содержание = expDocTypeNames(doc);
  doc.Сумма = sumExpenseRows(doc.Расходы);
  if (expDraftIsNew) {
    appData.Expenses.unshift(doc);
  } else {
    var gi = -1;
    for (var i = 0; i < appData.Expenses.length; i++) if (appData.Expenses[i].Идентификатор === doc.Идентификатор) { gi = i; break; }
    if (gi >= 0) appData.Expenses[gi] = doc; else appData.Expenses.unshift(doc);
  }
  saveSt(); queueSheetUpsert("Expenses", doc);
  expDraft = null; expRowSel.clear(); expCtx.mode = null; expCtx.rowDraft = null; expCtx.isCopy = false; cardDirty = false; expDraftIsNew = false;
  closeModal(true);
  saveUiTransition();
  showToast("Сохранено");
}
function updateExpRowSelBar() {
  var btn = document.getElementById("expRowSelBtn"), cnt = document.getElementById("expRowSelCnt");
  if (btn) btn.classList.toggle("show", expRowSel.size > 0);
  if (cnt) cnt.textContent = expRowSel.size > 0 ? String(expRowSel.size) : "";
}
function clearExpRowSel() { expRowSel.clear(); refreshExpRowSelectionUI(); }
function refreshExpRowSelectionUI() {
  if (!expDraft) return;
  document.querySelectorAll("#expRowsList .exp-row-wrap").forEach(function(w) {
    var idx = Number(w.dataset.erow), row = w.querySelector(".exp-row");
    if (row) row.classList.toggle("selected", expRowSel.has(idx));
  });
  updateExpRowSelBar();
}
function expRowTargets(idx) { return expRowSel.size ? Array.from(expRowSel) : (idx >= 0 ? [idx] : []); }
function execExpRowDelete(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!expDraft) return;
  var targets = expRowTargets(idx); if (!targets.length) return;
  closeAllExpRowSwipes(); syncExpDocFields();
  startExpRowDelete(targets);
}
function execExpRowCopy(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!expDraft) return;
  var targets = expRowTargets(idx); if (!targets.length) return;
  closeAllExpRowSwipes(); syncExpDocFields();
  expDraft.Расходы = expDraft.Расходы || [];
  var newRows = [];
  targets.sort(function(a, b) { return a - b; }).forEach(function(i) {
    var src = expDraft.Расходы[i]; if (!src) return;
    var cp = deepCloneExp(src);
    cp.Идентификатор = genUUID(); cp.ДатаФактическаяОплаты = expDraft.Дата; cp.ДатаПлановаяОплаты = expDraft.Дата;
    newRows.push(cp);
  });
  if (!newRows.length) return;
  newRows.forEach(function(r) { expDraft.Расходы.push(r); });
  recalcExpenseDraftTotal(expDraft); expDraft.Содержание = expDocTypeNames(expDraft); expRowSel.clear(); cardDirty = true;
  renderExpenseDocModal();
}
function closeAllExpRowSwipes(except) {
  document.querySelectorAll(".exp-row-wrap.sw-open-l, .exp-row-wrap.sw-open-r").forEach(function(w) { if (w !== except && w._resetExpRow) w._resetExpRow(); });
}
var EXP_ROW_OPEN_SHIFT = 72;
function bindExpRows() {
  document.querySelectorAll("#expRowsList .exp-row-wrap").forEach(function(wrap) {
    if (wrap.classList.contains("exp-row-pending-wrap")) return;
    var row = wrap.querySelector(".exp-row"), idx = Number(wrap.dataset.erow);
    if (!row) return;
    var copyBtn = wrap.querySelector(".exp-row-btn.copy"), delBtn = wrap.querySelector(".exp-row-btn.del");
    var base = 0, sx = 0, sy = 0, dragging = false, moved = false, lpTimer = null, pressTimer = null, lpFired = false, dx = 0, side = 0, hotSide = 0, lastY = 0, paintState = false;
    var expPaintOrig = null, expPaintAnchor = null, expCurX = 0, expCurY = 0;
    function clearHot() {
      hotSide = 0;
      [copyBtn, delBtn].forEach(function(b) { if (b) { b.classList.remove("hot"); b.style.removeProperty("--hot-w"); } });
    }
    function applyHot(next) {
      var over = Math.abs(next) - EXP_ROW_OPEN_SHIFT;
      if (over > 0.5) {
        var hs = next < 0 ? -1 : 1;
        if (hotSide !== hs) { clearHot(); hotSide = hs; var hb = hs < 0 ? delBtn : copyBtn; if (hb) hb.classList.add("hot"); }
        var btn = hs < 0 ? delBtn : copyBtn;
        if (btn) btn.style.setProperty("--hot-w", Math.max(54, Math.min(Math.abs(next) - 16, wrap.offsetWidth - 16)) + "px");
      } else clearHot();
    }
    function setOffset(off) {
      base = off; row.style.transform = off ? "translateX(" + off + "px)" : "";
      wrap.classList.toggle("sw-open-r", off > 8); wrap.classList.toggle("sw-open-l", off < -8);
    }
    wrap._resetExpRow = function() {
      clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); clearHot();
      if (base !== 0) { row.style.transition = "transform 0.26s cubic-bezier(0.22,1,0.36,1)"; setOffset(0); }
    };
    function paintRange(x, y) {
      expCurX = x; expCurY = y;
      if (!expPaintAnchor) return;
      var pad = 24;
      var left = Math.min(expPaintAnchor.left, x - pad), right = Math.max(expPaintAnchor.right, x + pad);
      var top = Math.min(expPaintAnchor.top, y - pad), bottom = Math.max(expPaintAnchor.bottom, y + pad);
      var changed = false;
      document.querySelectorAll("#expRowsList .exp-row-wrap").forEach(function(w) {
        var r = w.getBoundingClientRect();
        var inter = !(r.bottom < top || r.top > bottom || r.right < left || r.left > right);
        var wi = Number(w.dataset.erow);
        var desire = inter ? paintState : !!(expPaintOrig && expPaintOrig.has(wi));
        if (desire && !expRowSel.has(wi)) { expRowSel.add(wi); changed = true; }
        else if (!desire && expRowSel.has(wi)) { expRowSel.delete(wi); changed = true; }
      });
      if (changed) refreshExpRowSelectionUI();
    }
    function end(e) {
      clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing");
      mdStopSelectionAutoScroll();
      if (lpFired) { lpFired = false; sx = 0; sy = 0; dragging = false; clearHot(); return; }
      if (dragging) {
        dragging = false; sx = 0; sy = 0;
        var hs = hotSide;
        if (hs) {
          clearHot();
          row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)";
          setOffset(0);
          if (hs < 0) execExpRowDelete(idx); else execExpRowCopy(idx);
          return;
        }
        row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)";
        if (base !== 0) { var startAbs = Math.abs(base); setOffset(Math.abs(dx) < startAbs * 0.55 ? 0 : base); }
        else if (dx <= -36) setOffset(-EXP_ROW_OPEN_SHIFT);
        else if (dx >= 36) setOffset(EXP_ROW_OPEN_SHIFT);
        else setOffset(0);
        return;
      }
      sx = 0; sy = 0;
      if (base !== 0) { row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)"; setOffset(0); return; }
      if (moved || Date.now() - lastListScrollTs < 350) { moved = false; return; }
      if (expRowSel.size > 0) { if (expRowSel.has(idx)) expRowSel.delete(idx); else expRowSel.add(idx); refreshExpRowSelectionUI(); }
      else openExpenseRowModal(idx, false);
    }
    row.addEventListener("pointerdown", function(e) {
      if (e.target.closest(".exp-row-btn")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      closeAllExpRowSwipes(wrap);
      clearHot();
      sx = e.clientX; sy = e.clientY; lastY = e.clientY; dx = base; dragging = false; moved = false; lpFired = false;
      expCurX = e.clientX; expCurY = e.clientY; mdStopSelectionAutoScroll();
      side = base > 0 ? 1 : (base < 0 ? -1 : 0);
      clearTimeout(lpTimer); clearTimeout(pressTimer);
      if (base === 0) {
        if (expRowSel.size === 0) pressTimer = setTimeout(function() { if (!dragging && !lpFired && base === 0 && expRowSel.size === 0) row.classList.add("sel-pressing"); }, 220);
        lpTimer = setTimeout(function() {
          if (dragging || base !== 0) return;
          clearTimeout(pressTimer); row.classList.remove("sel-pressing");
          lpFired = true; lastY = sy;
          if (navigator.vibrate) navigator.vibrate(25);
          expPaintOrig = new Set(expRowSel);
          var __er = row.getBoundingClientRect();
          expPaintAnchor = { left: __er.left, right: __er.right, top: __er.top, bottom: __er.bottom };
          paintState = !expRowSel.has(idx);
          if (paintState) expRowSel.add(idx); else expRowSel.delete(idx);
          refreshExpRowSelectionUI();
          mdStartSelectionAutoScroll(row, function() { return { x: expCurX, y: expCurY }; }, function() { paintRange(expCurX, expCurY); }, function(dy) { if (expPaintAnchor) { expPaintAnchor.top -= dy; expPaintAnchor.bottom -= dy; } });
          if (row.setPointerCapture) { try { row.setPointerCapture(e.pointerId); } catch (err) {} }
          if (window.getSelection) { try { window.getSelection().removeAllRanges(); } catch (err) {} }
        }, 480);
      }
    });
    row.addEventListener("pointermove", function(e) {
      if (sx === 0 && sy === 0) return;
      if (lpFired) {
        if (e.cancelable) e.preventDefault();
        paintRange(e.clientX, e.clientY);
        lastY = e.clientY;
        return;
      }
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!dragging && (Math.abs(mx) > 8 || Math.abs(my) > 8)) { moved = true; clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); }
      if (!dragging && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.15) {
        dragging = true; clearTimeout(lpTimer); clearTimeout(pressTimer); row.style.transition = "none";
        if (side === 0) side = mx > 0 ? 1 : -1;
        if (row.setPointerCapture) { try { row.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (dragging) {
        if (e.cancelable) e.preventDefault();
        var next = base + mx;
        if (side === 1 && next < 0) next = 0;
        if (side === -1 && next > 0) next = 0;
        var maxDrag = Math.max(EXP_ROW_OPEN_SHIFT, wrap.offsetWidth - 12);
        dx = Math.max(-maxDrag, Math.min(maxDrag, next));
        row.style.transform = "translateX(" + dx + "px)";
        wrap.classList.toggle("sw-open-r", dx > 8); wrap.classList.toggle("sw-open-l", dx < -8);
        applyHot(dx);
      }
    });
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", function() {
      clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); clearHot(); sx = 0; sy = 0; dragging = false; moved = false; lpFired = false;
      mdStopSelectionAutoScroll();
      row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)"; setOffset(0);
    });
    row.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    row.addEventListener("selectstart", function(e) { e.preventDefault(); });
  });
}
function returnToExpenseDoc() {
  if (!expDraft) { expCtx.mode = null; closeModal(true); return; }
  expCtx.mode = "doc"; expCtx.rowDraft = null;
  renderExpenseDocModal();
}
function openExpenseRowModal(idx, isNew) {
  if (!expDraft) return;
  closeAllExpRowSwipes();
  var docDate = expDraft.Дата || fmtRuDT(getTZNow()), base;
  if (isNew) base = { ВидРасхода: "", ВидРасходаНаименование: "", СуммаРасхода: "", ДатаПлановаяОплаты: docDate, ДатаФактическаяОплаты: docDate, Идентификатор: genUUID(), Описание: "" };
  else { var src = (expDraft.Расходы || [])[idx]; if (!src) return; base = deepCloneExp(src); base.ДатаФактическаяОплаты = docDate; base.ДатаПлановаяОплаты = docDate; }
  expCtx.rowIsNew = !!isNew; expCtx.rowIdx = isNew ? -1 : idx; expCtx.rowDraft = base; expCtx.mode = "row";
  expRowSel.clear();
  renderExpenseRowModal();
}
function expNormText(s) { return String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim(); }
function expCapFirst(s) { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }
function expTransportInfo(text, dateStr) {
  var t = expNormText(text); if (!t) return null;
  if (t.indexOf("мцд") !== -1) return { key: "мцд", name: "МЦД", rateKey: "mcd", sum: transportRateFor("mcd", dateStr) };
  if (t.indexOf("метро") !== -1) return { key: "метро", name: "Метро", rateKey: "metroBus", sum: transportRateFor("metroBus", dateStr) };
  if (t.indexOf("автобус") !== -1) return { key: "автобус", name: "Автобус", rateKey: "metroBus", sum: transportRateFor("metroBus", dateStr) };
  if (/трамва/.test(t)) return { key: "трамвай", name: "Трамвай", sum: 75 };
  return null;
}
function expIsTransportType(v) { return expNormText(v).indexOf("транспорт") !== -1; }
function getExpenseTypeList(current) {
  var seen = {}, out = [];
  function add(v) { v = String(v || "").trim(); if (!v || v === "__new__") return; var k = expNormText(v); if (seen[k]) return; seen[k] = 1; out.push(v); }
  ((appSettings.dicts && appSettings.dicts.expenseTypes) || []).forEach(add);
  (appData.Expenses || []).forEach(function(doc) { (doc.Расходы || []).forEach(function(r) { add(r.ВидРасходаНаименование); }); });
  if (expDraft) (expDraft.Расходы || []).forEach(function(r) { add(r.ВидРасходаНаименование); });
  add(current);
  out.sort(function(a, b) { return a.localeCompare(b, "ru"); });
  return out;
}
function setExpTypeVal(val, opts) {
  var inp = document.getElementById("er_type"); if (!inp) return;
  if (String(val || "") === "__new__") val = "";
  inp.value = String(val || "");
  var box = inp.closest(".csel");
  if (box) {
    var cur = String(val || "");
    box.querySelectorAll(".csel-opt").forEach(function(o) {
      var ov = String(o.getAttribute("data-v") || "");
      var isNew = ov === "__new__";
      var isS = !isNew && ov === cur;
      o.classList.toggle("sel", isS);
      var chk = o.querySelector(".csel-chk");
      if (isS) { if (!chk) cselAddCheck(o); }
      else if (chk) chk.remove();
    });
    var lbl = box.querySelector(".csel-val"), sel = box.querySelector(".csel-opt.sel .csel-lbl, .csel-opt.sel span");
    if (lbl) lbl.textContent = sel ? sel.textContent : (cur || "— Пусто —");
  }
  if (!(opts && opts.skipDesc)) renderExpDescChips();
  if (!(opts && opts.skipSum)) renderExpSumChips();
  if (!(opts && opts.skipTransport)) refreshTransportDefaultAmount();
}
function refreshTransportDefaultAmount() {
  var typeEl = document.getElementById("er_type"), descEl = document.getElementById("er_desc"), sumEl = document.getElementById("er_sum");
  if (!typeEl || !descEl || !sumEl) return;
  if (!expIsTransportType(typeEl.value)) return;
  var docDate = (expDraft && expDraft.Дата) ? expDraft.Дата : fmtRuDT(getTZNow());
  var tr = expTransportInfo(descEl.value, docDate); if (!tr) return;
  var cur = sumEl.value.trim();
  if (!cur || parseMoney(cur) === 0) { sumEl.value = fmtAmountPlain(tr.sum); syncExpClearOnly("er_sum"); }
}
function renderExpenseRowModal() {
  if (!expCtx.rowDraft || !expDraft) return;
  var m = document.getElementById("mSheet"); if (!m) return;
  m.classList.remove("list-modal", "exp-doc-modal"); m.classList.add("form-modal", "exp-row-modal");
  document.body.classList.add("form-open");
  var rd = expCtx.rowDraft, docDate = expDraft.Дата || fmtRuDT(getTZNow());
  var typeVal = rd.ВидРасходаНаименование || "", descVal = rd.Описание || "";
  var sumVal = (rd.СуммаРасхода !== "" && rd.СуммаРасхода !== undefined && rd.СуммаРасхода !== null) ? fmtAmountPlain(rd.СуммаРасхода) : "";
  m.innerHTML = '<div class="m-head"><h2>' + (expCtx.rowIsNew ? "Новая строка" : "Строка расхода") + '</h2><div class="m-head-acts"><button type="button" class="close-round" title="Назад" onclick="returnToExpenseDoc()">' + X_SVG + '</button></div></div>' +
    '<div class="exp-row-scroll">' +
      '<div class="fg"><label>Вид расхода</label><div id="wrap_er_type">' + buildSelect("er_type", appendNewOpt(getExpenseTypeList(typeVal), "Новый вид расхода"), typeVal, "onExpenseTypeSelect(value)", "", "expenseTypes") + '</div><div class="exp-chips" id="erTypeChips"></div></div>' +
      '<div class="fg"><label>Описание</label><div class="desc-picker"><div class="exp-inp-wrap" id="wrap_er_desc"><input type="text" class="fc" id="er_desc" value="' + esc(descVal) + '" placeholder="Например: поездка в аэропорт" autocomplete="off" oninput="onExpDescInput()" /><button type="button" class="exp-clear" onclick="clearExpField(\'er_desc\')" aria-label="Очистить">' + X_SVG + '</button><button type="button" class="desc-drop-btn" onclick="toggleDescDropdown(event)" title="Сохранённые описания" aria-label="Сохранённые описания"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button></div><div class="desc-menu" id="erDescMenu">' + renderExpDescMenuHtml() + '</div></div><div class="exp-chips" id="erDescChips"></div></div>' +
      '<div class="fg"><label>Сумма</label><div class="exp-inp-wrap" id="wrap_er_sum"><input type="text" inputmode="decimal" class="fc" id="er_sum" value="' + esc(sumVal) + '" placeholder="0" autocomplete="off" oninput="onExpAmountInput(this)" /><button type="button" class="exp-clear" onclick="clearExpField(\'er_sum\')" aria-label="Очистить">' + X_SVG + '</button></div><div class="exp-chips" id="erSumChips"></div></div>' +
    '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveExpenseRow()">' + (expCtx.rowIsNew ? "Создать" : "Сохранить") + '</button></div>';
  syncExpRowClears(); renderExpTypeChips(); renderExpDescChips(); renderExpSumChips();
}
function getExpenseDescList() {
  var seen = {}, out = [];
  function add(v) { v = String(v || "").trim(); if (!v) return; var k = v.toLowerCase().replace(/ё/g, "е"); if (seen[k]) return; seen[k] = 1; out.push(v); }
  (appData.Expenses || []).forEach(function(doc) { (doc.Расходы || []).forEach(function(r) { add(r.Описание); }); });
  if (expDraft) (expDraft.Расходы || []).forEach(function(r) { add(r.Описание); });
  out.sort(function(a, b) { return a.localeCompare(b, "ru"); });
  return out;
}
function renderExpDescMenuHtml() {
  var list = getExpenseDescList();
  if (!list.length) return '<div class="desc-empty">Нет сохранённых описаний</div>';
  var curEl = document.getElementById("er_desc"), cur = curEl ? String(curEl.value || "").trim() : "";
  return list.map(function(v) {
    var isSel = cur && v.toLowerCase().replace(/ё/g, "е") === cur.toLowerCase().replace(/ё/g, "е");
    return '<div class="desc-opt' + (isSel ? " sel" : "") + '" data-v="' + esc(v) + '">' +
      '<span class="desc-opt-txt" onclick="setExpDescValue(this)">' + esc(v) + '</span>' +
      '<button type="button" class="desc-opt-btn chk" title="Установить значение" aria-label="Установить значение" onclick="setExpDescValue(this,event)">' + SW_ICONS.done + '</button>' +
      '<button type="button" class="desc-opt-btn plus" title="Добавить через запятую" aria-label="Добавить через запятую" onclick="appendExpDescValue(this,event)">' + PLUS_SVG + '</button>' +
    '</div>';
  }).join("");
}
function toggleDescDropdown(ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var menu = document.getElementById("erDescMenu"); if (!menu) return;
  var open = !menu.classList.contains("open");
  if (open) { hideInlineSuggs(); menu.innerHTML = renderExpDescMenuHtml(); menu.classList.add("open"); }
  else menu.classList.remove("open");
}
function closeDescDropdown() {
  var menu = document.getElementById("erDescMenu"); if (menu) menu.classList.remove("open");
}
function findExpenseTypeByDesc(desc) {
  var q = expNormText(desc); if (!q) return "";
  var rows = expenseHistoryRows(true);
  function lookup(text) {
    var v = expNormText(text); if (!v) return "";
    var best = "", bestTs = -1, seen = false;
    rows.forEach(function(r) {
      if (!r.type || expNormText(r.desc) !== v) return;
      if (!seen || r.dateTs >= bestTs) { seen = true; bestTs = r.dateTs; best = r.type; }
    });
    return best;
  }
  var direct = lookup(desc);
  if (direct) return direct;
  var parts = String(desc || "").split(/\s*,\s*/);
  for (var i = parts.length - 1; i >= 0; i--) {
    var hit = lookup(parts[i]);
    if (hit) return hit;
  }
  return "";
}
function applyExpenseTypeFromDesc(desc, onlyIfEmpty) {
  var typeEl = document.getElementById("er_type");
  if (onlyIfEmpty && typeEl && String(typeEl.value || "").trim()) return;
  var type = findExpenseTypeByDesc(desc);
  if (type) setExpTypeVal(type);
}
function setExpDescValue(el, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var row = el && el.closest ? el.closest(".desc-opt") : null;
  var val = row ? (row.getAttribute("data-v") || "") : "";
  var f = document.getElementById("er_desc"); if (!f) return;
  f.value = val;
  syncExpClearOnly("er_desc");
  applyExpenseTypeFromDesc(val, false);
  refreshTransportDefaultAmount();
  closeDescDropdown();
}
function appendExpDescValue(el, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var row = el && el.closest ? el.closest(".desc-opt") : null;
  var val = row ? String(row.getAttribute("data-v") || "").trim() : "";
  if (!val) return;
  var f = document.getElementById("er_desc"); if (!f) return;
  var cur = String(f.value || "").trim();
  if (!cur) cur = val;
  else {
    var has = cur.split(/\s*,\s*/).some(function(x) { return x.toLowerCase().replace(/ё/g, "е") === val.toLowerCase().replace(/ё/g, "е"); });
    if (!has) cur = cur.replace(/[\s,]+$/, "") + ", " + val;
  }
  f.value = cur;
  syncExpClearOnly("er_desc");
  applyExpenseTypeFromDesc(cur, false);
  refreshTransportDefaultAmount();
}
document.addEventListener("pointerdown", function(e) {
  if (e.target && e.target.closest && e.target.closest(".desc-picker")) return;
  closeDescDropdown();
}, true);
function syncExpClearOnly(id) { var el = document.getElementById(id), w = document.getElementById("wrap_" + id); if (el && w) w.classList.toggle("has-val", !!el.value); }
function syncExpRowClears() { ["er_desc", "er_sum"].forEach(syncExpClearOnly); }
function clearExpField(id) {
  var el = document.getElementById(id); if (!el) return;
  el.value = ""; syncExpClearOnly(id);
  el.focus();
}
function onExpTypeChange(value) { renderExpDescChips(); renderExpSumChips(); refreshTransportDefaultAmount(); }
function onExpDescInput() { syncExpClearOnly("er_desc"); refreshTransportDefaultAmount(); }
/* ---------- Подсказки при вводе ---------- */
function inlineSuggestItems(kind) {
  var seen = {}, out = [];
  function add(v) {
    v = String(v || "").trim().slice(0, 2000); if (!v) return;
    var k = cselNorm(v); if (seen[k]) return; seen[k] = 1; out.push(v);
  }
  if (kind === "desc") return getExpenseDescList();
  if (kind === "product") {
    (appData.Buy || []).forEach(function(l) { (l.Товары || []).forEach(function(x) { add(x && x.Товар); }); });
    if (typeof buyCtx !== "undefined" && buyCtx.draft) (buyCtx.draft.Товары || []).forEach(function(x) { add(x && x.Товар); });
    if (typeof buyCtx !== "undefined" && buyCtx.itemDraft) add(buyCtx.itemDraft.Товар);
  }
  out.sort(function(a, b) { return a.localeCompare(b, "ru"); });
  return out;
}
function hideInlineSuggs(exceptId) {
  document.querySelectorAll(".inline-sugg.show").forEach(function(b) { if (b.id !== exceptId) { b.classList.remove("show"); b.innerHTML = ""; b._items = null; } });
}
function inlineSuggUpdate(input, kind) {
  if (!input) return;
  var boxId = input.getAttribute("data-sugg-box") || ("sugg_" + input.id);
  var box = document.getElementById(boxId); if (!box) return;
  var raw = String(input.value || ""), prefix = "", query = raw;
  if (kind === "desc" && raw.lastIndexOf(",") >= 0) {
    var ci = raw.lastIndexOf(",");
    prefix = raw.slice(0, ci).replace(/\s+$/, "") + ", ";
    query = raw.slice(ci + 1).trim();
  } else query = raw.trim();
  var nq = cselNorm(query);
  if (!nq) { box.classList.remove("show"); box.innerHTML = ""; box._items = null; return; }
  var items = inlineSuggestItems(kind).filter(function(v) { return cselNorm(v).indexOf(nq) !== -1 && cselNorm(v) !== nq; });
  items.sort(function(a, b) { var sa = cselNorm(a).indexOf(nq) === 0 ? 0 : 1, sb = cselNorm(b).indexOf(nq) === 0 ? 0 : 1; if (sa !== sb) return sa - sb; return a.localeCompare(b, "ru"); });
  items = items.slice(0, kind === "desc" ? 3 : 6);
  if (!items.length) { box.classList.remove("show"); box.innerHTML = ""; box._items = null; return; }
  hideInlineSuggs(boxId);
  box._items = items; box._prefix = prefix; box._inputId = input.id; box._kind = kind;
  box.innerHTML = items.map(function(v, i) {
    return '<button type="button" class="inline-sugg-item" onpointerdown="inlineSuggPick(event,\'' + boxId + '\',' + i + ')" onclick="inlineSuggPick(event,\'' + boxId + '\',' + i + ')"><span>' + cselHighlightHtml(v, query) + '</span></button>';
  }).join("");
  box.classList.add("show");
}
function inlineSuggPick(ev, boxId, idx) {
  if (ev) { ev.preventDefault(); ev.stopPropagation(); }
  var box = document.getElementById(boxId); if (!box || !box._items) return;
  var v = box._items[idx]; if (v === undefined) return;
  var inp = document.getElementById(box._inputId); if (!inp) return;
  inp.value = (box._prefix || "") + v;
  box.classList.remove("show"); box.innerHTML = ""; box._items = null;
  if (box._kind === "desc" && inp.id === "er_desc") applyExpenseTypeFromDesc(inp.value, false);
  try { inp.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) { onExpDescInput(); }
  try { inp.focus(); var L = inp.value.length; inp.setSelectionRange(L, L); } catch (e2) {}
}
document.addEventListener("pointerdown", function(e) {
  if (e.target && e.target.closest && e.target.closest(".inline-sugg")) return;
  hideInlineSuggs();
}, true);
function onExpAmountInput(el) { var v = String(el.value || "").replace(/[^\d.,\s]/g, ""); if (v !== el.value) el.value = v; syncExpClearOnly("er_sum"); }
function setExpTypeChip(val) { setExpTypeVal(val); }
function addExpDescChip(val) {
  var f = document.getElementById("er_desc"); if (!f) return; val = String(val || "").trim(); if (!val) return;
  var cur = f.value.trim();
  if (!cur) f.value = val;
  else {
    var has = cur.split(/\s*,\s*/).some(function(x) { return x.toLowerCase() === val.toLowerCase(); });
    if (!has) f.value = cur + ", " + val;
  }
  syncExpClearOnly("er_desc");
  applyExpenseTypeFromDesc(val, true);
  refreshTransportDefaultAmount();
}
function addExpAmountChip(val) {
  var f = document.getElementById("er_sum"); if (!f) return;
  var n = round2(parseMoney(f.value) + expNum(val));
  f.value = fmtAmountPlain(n); syncExpClearOnly("er_sum");
}
function expenseHistoryRows(excludeCurrent) {
  var rows = [];
  function addDoc(doc) {
    if (!doc) return;
    (doc.Расходы || []).forEach(function(r) {
      if (excludeCurrent && expCtx.mode === "row" && !expCtx.rowIsNew && expCtx.rowDraft && doc === expDraft && r.Идентификатор && r.Идентификатор === expCtx.rowDraft.Идентификатор) return;
      var dt = parseRuDate(r.ДатаФактическаяОплаты || r.ДатаПлановаяОплаты || doc.Дата);
      rows.push({ type: String(r.ВидРасходаНаименование || "").trim(), desc: String(r.Описание || "").trim(), sum: round2(expNum(r.СуммаРасхода)), dateTs: dt ? dt.getTime() : 0 });
    });
  }
  (appData.Expenses || []).forEach(function(d) { if (expDraft && !expDraftIsNew && d.Идентификатор === expDraft.Идентификатор) return; addDoc(d); });
  if (expDraft) addDoc(expDraft);
  return rows;
}
function pickRecentUnique(rows, field, max, filterFn) {
  var seen = {}, out = [];
  rows.filter(filterFn || function() { return true; }).slice().sort(function(a, b) { return b.dateTs - a.dateTs; }).forEach(function(r) {
    var v = r[field]; if (!v) return; var k = v.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(v);
  });
  return out.slice(0, max);
}
function pickPopularUnique(rows, field, max, filterFn) {
  var now = getTZNow().getTime(), cutoff = now - 30 * 86400000, map = {};
  rows.filter(filterFn || function() { return true; }).forEach(function(r) {
    var v = r[field]; if (!v) return; if (!r.dateTs || r.dateTs < cutoff || r.dateTs > now + 86400000) return;
    var k = v.toLowerCase(); if (!map[k]) map[k] = { v: v, count: 0, last: 0 };
    map[k].count++; if (r.dateTs > map[k].last) map[k].last = r.dateTs;
  });
  return Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) { return b.count - a.count || b.last - a.last || a.v.localeCompare(b.v, "ru"); }).slice(0, max).map(function(x) { return x.v; });
}
function pickRecentAmounts(rows, max) {
  var seen = {}, out = [];
  rows.slice().sort(function(a, b) { return b.dateTs - a.dateTs; }).forEach(function(r) { if (!(r.sum > 0)) return; var k = String(r.sum); if (seen[k]) return; seen[k] = 1; out.push(r.sum); });
  return out.slice(0, max);
}
function pickPopularAmounts(rows, max) {
  var now = getTZNow().getTime(), cutoff = now - 30 * 86400000, map = {};
  rows.forEach(function(r) {
    if (!(r.sum > 0)) return; if (!r.dateTs || r.dateTs < cutoff || r.dateTs > now + 86400000) return;
    var k = String(r.sum); if (!map[k]) map[k] = { v: r.sum, count: 0, last: 0 };
    map[k].count++; if (r.dateTs > map[k].last) map[k].last = r.dateTs;
  });
  return Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) { return b.count - a.count || b.last - a.last || b.v - a.v; }).slice(0, max).map(function(x) { return x.v; });
}
function expChipHtml(items, fnName, isAmount) {
  if (!items || !items.length) return "";
  return '<div class="exp-chip-row">' + items.map(function(v) {
    var display = isAmount ? ("+ " + fmtMoney(v)) : v;
    return '<button type="button" class="exp-chip' + (isAmount ? ' amount' : '') + '" data-v="' + esc(String(v)) + '" onclick="' + fnName + '(this.getAttribute(\'data-v\'))">' + esc(display) + '</button>';
  }).join("") + '</div>';
}
function pickMixedUnique(rows, field, max, filterFn) {
  var list = rows.filter(filterFn || function() { return true; }), map = {}, now = getTZNow().getTime();
  list.forEach(function(r) {
    var v = r[field]; if (!v) return;
    var k = String(v).toLowerCase();
    if (!map[k]) map[k] = { v: v, count: 0, last: 0 };
    map[k].count++;
    if (r.dateTs && r.dateTs > map[k].last) map[k].last = r.dateTs;
  });
  var arr = Object.keys(map).map(function(k) { return map[k]; });
  arr.forEach(function(e) {
    var days = e.last ? Math.max(0, (now - e.last) / 86400000) : 3650;
    var recency = e.last ? Math.max(0, 1 - days / 180) : 0;
    e.score = e.count + recency * 1.6;
  });
  arr.sort(function(a, b) { return b.score - a.score || b.last - a.last || b.count - a.count || a.v.localeCompare(b.v, "ru"); });
  return arr.slice(0, max).map(function(x) { return x.v; });
}
function pickMixedAmounts(rows, max) {
  var map = {}, now = getTZNow().getTime();
  rows.forEach(function(r) {
    if (!(r.sum > 0)) return;
    var k = String(r.sum);
    if (!map[k]) map[k] = { v: r.sum, count: 0, last: 0 };
    map[k].count++;
    if (r.dateTs && r.dateTs > map[k].last) map[k].last = r.dateTs;
  });
  var arr = Object.keys(map).map(function(k) { return map[k]; });
  arr.forEach(function(e) {
    var days = e.last ? Math.max(0, (now - e.last) / 86400000) : 3650;
    var recency = e.last ? Math.max(0, 1 - days / 180) : 0;
    e.score = e.count + recency * 1.6;
  });
  arr.sort(function(a, b) { return b.score - a.score || b.last - a.last || b.count - a.count || b.v - a.v; });
  return arr.slice(0, max).map(function(x) { return x.v; });
}
function renderExpTypeChips() {
  var el = document.getElementById("erTypeChips"); if (!el) return;
  var rows = expenseHistoryRows(true);
  el.innerHTML = expChipHtml(pickMixedUnique(rows, "type", 3), "setExpTypeChip");
}
function renderExpDescChips() {
  var el = document.getElementById("erDescChips"); if (!el) return;
  var typeEl = document.getElementById("er_type"), tv = expNormText(typeEl ? typeEl.value : "");
  var rows = expenseHistoryRows(true);
  var filter = tv ? function(r) { return expNormText(r.type) === tv; } : null;
  var vals = pickMixedUnique(rows, "desc", 3, filter);
  if (expIsTransportType(tv)) {
    var merged = ["Метро", "Автобус", "Трамвай", "МЦД"];
    vals.forEach(function(v) { if (merged.length < 3 && !merged.some(function(x) { return expNormText(x) === expNormText(v); })) merged.push(v); });
    vals = merged.slice(0, 3);
  }
  el.innerHTML = expChipHtml(vals, "addExpDescChip");
}
function pickExpSumChips(rows, typeValue, max) {
  max = max || 4;
  var tv = expNormText(typeValue), out = [], seen = {};
  function add(v) {
    v = round2(expNum(v));
    if (!(v > 0) || out.length >= max) return;
    var k = String(v);
    if (seen[k]) return;
    seen[k] = 1; out.push(v);
  }
  if (tv && expIsTransportType(tv)) {
    var tDate = (expDraft && expDraft.Дата) ? expDraft.Дата : fmtRuDT(getTZNow());
    add(transportRateFor("metroBus", tDate)); add(transportRateFor("mcd", tDate));
  }
  var typeRows = tv ? rows.filter(function(r) { return expNormText(r.type) === tv; }) : rows;
  pickRecentAmounts(typeRows, max).forEach(add);
  pickMixedAmounts(typeRows, max).forEach(add);
  if (typeRows !== rows) pickMixedAmounts(rows, max).forEach(add);
  pickRecentAmounts(rows, max).forEach(add);
  return out.slice(0, max);
}
function renderExpSumChips() {
  var el = document.getElementById("erSumChips"); if (!el) return;
  var rows = expenseHistoryRows(true);
  var typeEl = document.getElementById("er_type");
  var vals = pickExpSumChips(rows, typeEl ? typeEl.value : "", 4);
  el.innerHTML = expChipHtml(vals, "addExpAmountChip", true);
}
function saveExpenseRow() {
  if (!expDraft || expCtx.mode !== "row") return;
  var tEl = document.getElementById("er_type"), dEl = document.getElementById("er_desc"), sEl = document.getElementById("er_sum");
  var type = tEl ? tEl.value.trim() : "", desc = dEl ? dEl.value.trim() : "", sum = round2(expNum(sEl ? sEl.value : ""));
  if (type === "__new__") type = "";
  var row = expCtx.rowDraft || {}, oldName = String(row.ВидРасходаНаименование || "").trim();
  row.Идентификатор = row.Идентификатор || genUUID();
  row.ВидРасходаНаименование = type;
  row.ВидРасхода = type ? ((oldName.toLowerCase() === type.toLowerCase() && row.ВидРасхода) ? row.ВидРасхода : (findExpenseTypeId(type) || genUUID())) : "";
  row.Описание = desc; row.СуммаРасхода = sum;
  row.ДатаФактическаяОплаты = expDraft.Дата; row.ДатаПлановаяОплаты = expDraft.Дата;
  expDraft.Расходы = Array.isArray(expDraft.Расходы) ? expDraft.Расходы : [];
  if (expCtx.rowIsNew) expDraft.Расходы.push(row);
  else if (expCtx.rowIdx >= 0 && expDraft.Расходы[expCtx.rowIdx]) expDraft.Расходы[expCtx.rowIdx] = row;
  recalcExpenseDraftTotal(expDraft); expDraft.Содержание = expDocTypeNames(expDraft);
  cardDirty = true; expCtx.mode = "doc"; expCtx.rowDraft = null; expRowSel.clear();
  renderExpenseDocModal();
}
function updateSelBar() {
  var btn = document.getElementById("selClearBtn"), cnt = document.getElementById("selCnt");
  var n = selectedSet.size;
  if (btn) btn.classList.toggle("show", n > 0);
  if (cnt) cnt.textContent = n > 0 ? String(n) : "";
  document.body.classList.toggle("select-mode", n > 0);
  updateHeaderHeight();
}
function clearSelection() {
  selectedSet.clear(); updateSelBar();
  document.querySelectorAll(".card.selected").forEach(function(c) { c.classList.remove("selected"); });
}
function toggleSelectIdx(idx, cardEl) {
  if (selectedSet.has(idx)) { selectedSet.delete(idx); if (cardEl) cardEl.classList.remove("selected"); }
  else { selectedSet.add(idx); if (cardEl) cardEl.classList.add("selected"); }
  updateSelBar();
}
function toggleSelectWrap(wrap, idx, card) {
  var stackEl = wrap && wrap.closest ? wrap.closest(".card-stack") : null;
  if (!stackEl || stackEl.classList.contains("expanded")) { toggleSelectIdx(idx, card); return; }
  var targets = [];
  stackEl.querySelectorAll(".sw-wrap").forEach(function(w) { var c = w.querySelector(".card"); if (c) targets.push({ idx: Number(w.dataset.idx), card: c }); });
  if (!targets.length) { toggleSelectIdx(idx, card); return; }
  var allSel = targets.every(function(t) { return selectedSet.has(t.idx); });
  targets.forEach(function(t) {
    if (allSel) { selectedSet.delete(t.idx); t.card.classList.remove("selected"); }
    else { selectedSet.add(t.idx); t.card.classList.add("selected"); }
  });
  updateSelBar();
}
function closeAllSwipes(exceptWrap) {
  document.querySelectorAll(".sw-wrap").forEach(function(w) {
    if (w !== exceptWrap && w._resetOffset) w._resetOffset();
  });
}
function closePendingTodayAction() {
  var rec = pendingSwipes.find(function(x) { return !x.done && x.tabAt === "All"; });
  if (rec) undoPendingSwipe(rec.id);
}
var tcalDrag = null, tcalDragRaf = 0, tcalDragSuppressUntil = 0;
function tcalSnapMins(top, laneH) {
  laneH = laneH || (TCAL_HOUR_H * 24);
  if (!(laneH > 0)) return 0;
  var mins = Math.floor((top / laneH * 1440) / 30) * 30;
  if (mins < 0) mins = 0;
  if (mins > 23 * 60 + 30) mins = 23 * 60 + 30;
  return mins;
}
function tcalTimeText(mins) { return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60); }
function tcalDragPlace(clientY) {
  if (!tcalDrag) return;
  var laneRect = tcalDrag.lane.getBoundingClientRect();
  var top = clientY - laneRect.top - tcalDrag.grabOffsetY;
  var maxTop = Math.max(0, tcalDrag.laneH - 2);
  if (top < 0) top = 0; else if (top > maxTop) top = maxTop;
  tcalDrag.curTop = top;
  tcalDrag.lastClientY = clientY;
  tcalDrag.taskWrap.style.top = Math.round(top) + 'px';
  var mins = tcalSnapMins(top, tcalDrag.laneH);
  var hint = document.getElementById("tcalDragHint");
  if (hint) {
    hint.textContent = tcalTimeText(mins);
    hint.style.top = Math.max(0, Math.round(mins / 1440 * tcalDrag.laneH)) + "px";
  }
}
function tcalDragAutoScrollFrame() {
  if (!tcalDrag) { tcalDragRaf = 0; return; }
  var y = tcalDrag.lastClientY, host = mdFindScrollHost(tcalDrag.lane);
  var topLimit, bottomLimit;
  if (host && host.isConnected) {
    var r = host.getBoundingClientRect(); topLimit = r.top + 36; bottomLimit = r.bottom - 36;
  } else {
    host = null;
    var hdr = document.getElementById("appHdr");
    var topBase = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) : 50;
    var dock = document.getElementById("dock");
    var dockTop = (dock && getComputedStyle(dock).display !== "none" && !document.body.classList.contains("tab-settings")) ? dock.getBoundingClientRect().top : window.innerHeight;
    topLimit = topBase + 56; bottomLimit = Math.min(window.innerHeight, dockTop) - 56;
  }
  var delta = 0;
  if (y < topLimit) delta = -Math.min(30, 2 + (topLimit - y) * 0.32);
  else if (y > bottomLimit) delta = Math.min(30, 2 + (y - bottomLimit) * 0.32);
  if (delta) {
    if (host) host.scrollTop += delta; else { try { window.scrollBy(0, delta); } catch (e) {} }
    tcalDragPlace(y);
  }
  tcalDragRaf = requestAnimationFrame(tcalDragAutoScrollFrame);
}
function tcalDragCleanup(drag) {
  if (tcalDragRaf) { try { cancelAnimationFrame(tcalDragRaf); } catch (e) {} tcalDragRaf = 0; }
  window.removeEventListener("pointermove", tcalDragMove, true);
  window.removeEventListener("pointerup", tcalDragEnd, true);
  window.removeEventListener("pointercancel", tcalDragCancel, true);
  try {
    if (drag && drag.card && drag.card.releasePointerCapture && drag.pointerId !== undefined && drag.pointerId !== null) drag.card.releasePointerCapture(drag.pointerId);
  } catch (e) {}
  if (drag) {
    if (drag.taskWrap) { drag.taskWrap.classList.remove("tcal-drag-item"); drag.taskWrap.style.touchAction = ""; }
    if (drag.wrap) drag.wrap.classList.remove("tcal-dragging-wrap");
    if (drag.dayEl) drag.dayEl.classList.remove("tcal-drag-day");
  }
  document.body.classList.remove("tcal-dragging");
  var hint = document.getElementById("tcalDragHint");
  if (hint && hint.parentNode) hint.parentNode.removeChild(hint);
}
function tcalDragStart(wrap, card, sx, sy, pointerId) {
  if (tcalDrag) return false;
  if (currentTab !== "Today" || document.body.classList.contains("modal-open")) return false;
  var taskWrap = wrap && wrap.closest ? wrap.closest(".tcal-task-wrap") : null;
  var lane = taskWrap ? taskWrap.closest(".tcal-lane") : null;
  var dayEl = taskWrap ? taskWrap.closest(".tcal-day") : null;
  if (!taskWrap || !lane || !dayEl) return false;
  var laneRect = lane.getBoundingClientRect(), itemRect = taskWrap.getBoundingClientRect();
  if (!laneRect.height) return false;
  var top0 = parseFloat(String(taskWrap.style.top || "").replace("px", ""));
  if (isNaN(top0)) top0 = itemRect.top - laneRect.top;
  var laneH = lane.offsetHeight || laneRect.height || (TCAL_HOUR_H * 24);
  if (typeof clearSelection === "function") { try { clearSelection(); } catch (e1) {} }
  if (typeof closeAllSwipes === "function") { try { closeAllSwipes(); } catch (e2) {} }
  if (typeof hideInlineSuggs === "function") { try { hideInlineSuggs(); } catch (e3) {} }
  if (typeof closePageChooser === "function") { try { closePageChooser(); } catch (e4) {} }
  var ae = document.activeElement;
  if (ae && ae.blur && ae !== document.body) { try { ae.blur(); } catch (e5) {} }
  tcalDrag = {
    wrap: wrap, card: card, taskWrap: taskWrap, lane: lane, dayEl: dayEl,
    pointerId: pointerId, startY: sy, startTop: top0, curTop: top0,
    laneH: laneH, itemH: itemRect.height || card.offsetHeight || 48,
    grabOffsetY: sy - itemRect.top, lastClientY: sy,
    kind: wrap.dataset.tab === "Buy" ? "Buy" : "All", idx: Number(wrap.dataset.idx)
  };
  taskWrap.classList.add("tcal-drag-item");
  taskWrap.style.touchAction = "none";
  wrap.classList.add("tcal-dragging-wrap");
  dayEl.classList.add("tcal-drag-day");
  document.body.classList.add("tcal-dragging");
  var hint = document.createElement("div");
  hint.id = "tcalDragHint";
  hint.className = "tcal-drag-hint";
  lane.appendChild(hint);
  try { if (card.setPointerCapture && pointerId !== undefined && pointerId !== null) card.setPointerCapture(pointerId); } catch (e6) {}
  try { if (navigator.vibrate) navigator.vibrate(16); } catch (e7) {}
  tcalDragPlace(sy);
  try { tcalDragRaf = requestAnimationFrame(tcalDragAutoScrollFrame); } catch (e8) {}
  window.addEventListener("pointermove", tcalDragMove, true);
  window.addEventListener("pointerup", tcalDragEnd, true);
  window.addEventListener("pointercancel", tcalDragCancel, true);
  suppressClickUntil = Date.now() + 450;
  return true;
}
function tcalDragMove(ev) {
  if (!tcalDrag) return;
  if (ev.pointerId !== undefined && tcalDrag.pointerId !== undefined && ev.pointerId !== tcalDrag.pointerId) return;
  if (ev.cancelable) ev.preventDefault();
  tcalDragPlace(ev.clientY);
}
function tcalDragCancel(ev) {
  if (!tcalDrag) return;
  var drag = tcalDrag; tcalDrag = null;
  if (drag.taskWrap && drag.taskWrap.isConnected) drag.taskWrap.style.top = Math.round(drag.startTop) + "px";
  tcalDragCleanup(drag);
  tcalDragSuppressUntil = Date.now() + 450;
  suppressClickUntil = Date.now() + 450;
}
function tcalDragEnd(ev) {
  if (!tcalDrag) return;
  if (ev && ev.pointerId !== undefined && tcalDrag.pointerId !== undefined && ev.pointerId !== tcalDrag.pointerId) return;
  if (ev && ev.cancelable) ev.preventDefault();
  var drag = tcalDrag; tcalDrag = null;
  tcalDragCleanup(drag);
  tcalDragSuppressUntil = Date.now() + 500;
  suppressClickUntil = Date.now() + 500;
  var mins = tcalSnapMins(drag.curTop, drag.laneH);
  var hh = Math.floor(mins / 60), mm = mins % 60;
  var parts = String(drag.dayEl.getAttribute("data-day") || "").split("-");
  if (parts.length !== 3) return;
  var dtStr = pad2(+parts[2]) + "." + pad2(+parts[1]) + "." + parts[0] + " " + pad2(hh) + ":" + pad2(mm) + ":00";
  var kind = drag.kind, idx = drag.idx;
  var arr = kind === "Buy" ? appData.Buy : appData.All;
  var item = arr && arr[idx];
  if (!item) return;
  var prop = kind === "Buy" ? "Дата" : "ДатаВыполнения";
  var oldD = parseRuDate(item[prop]);
  if (oldD && fmtRuDT(oldD) === dtStr) {
    if (drag.taskWrap && drag.taskWrap.isConnected) drag.taskWrap.style.top = Math.round(drag.curTop) + "px";
    return;
  }
  if (typeof applySwipeProps !== "function") return;
  var props = {}; props[prop] = dtStr;
  var ch = applySwipeProps(kind, item, false, props);
  if (!ch) return;
  if (drag.taskWrap && drag.taskWrap.isConnected) drag.taskWrap.style.top = Math.round(mins / 1440 * drag.laneH) + "px";
  var prevTop = drag.startTop;
  try {
    showSwipeResultThen([idx], "Перенесено на " + pad2(hh) + ":" + pad2(mm), "warn", false, kind, {
      changes: [ch], scope: "tcal",
      onUndo: function() { if (drag.taskWrap && drag.taskWrap.isConnected) drag.taskWrap.style.top = Math.round(prevTop) + "px"; }
    });
  } catch (e) {}
}
var EDGE_ZONE = 22, EDGE_NAV_DIST = 64, edgeNavPid = null, edgeBackPid = null;
function focusTcalWrap(wrap) {
  if (!wrap) return;
  document.querySelectorAll(".tcal-task-wrap.tcal-focused").forEach(function(w) { if (w !== wrap) w.classList.remove("tcal-focused"); });
  wrap.classList.add("tcal-focused");
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
  try { wrap.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e2) {}
}
function bindCards(root) {
  (root || document).querySelectorAll(".sw-wrap").forEach(function(wrap) {
    if (wrap._swBound) return;
    wrap._swBound = true;
    var card = wrap.querySelector(".card"), tab = wrap.dataset.tab, idx = Number(wrap.dataset.idx);
    var stackEl = wrap.closest(".card-stack"), isStackTopWrap = wrap.classList.contains("stack-top"), groupStack = null;
    var schedTaskWrap = wrap.closest ? wrap.closest(".tcal-task-wrap") : null;
    var edgeL = wrap.querySelector('[data-edge="left"]'), edgeR = wrap.querySelector('[data-edge="right"]');
    var leftAct = wrap.querySelector(".sw-left"), rightAct = wrap.querySelector(".sw-right");
    var openShift = (tab === "All" || tab === "Buy") ? 136 : 84;
    var sx = 0, sy = 0, lastY = 0, dx = 0, baseOffset = 0, startOffset = 0, swipeSide = 0, dragging = false, moved = false, lpTimer = null, pressTimer = null, lpFired = false, hotAction = "", paintState = false;
    var lastMoveT = 0, lastMoveX = 0, vx = 0;
    var paintAnchorRect = null, paintOrig = null, curX = 0, curY = 0;
    var selDragEls = [], selDragStarted = false;
    function collectSelDrag() {
      selDragEls = [];
      if (selectedSet.size > 1) {
        document.querySelectorAll('.sw-wrap[data-tab="' + tab + '"]').forEach(function(w) {
          if (w === wrap || w.classList.contains("removing")) return;
          var wi = Number(w.dataset.idx);
          if (selectedSet.has(wi)) { var c = w.querySelector(".card"); if (c) selDragEls.push(c); }
        });
      }
      selDragEls.forEach(function(c) { c.style.transition = "none"; });
    }
    function applySelDrag(d) { selDragEls.forEach(function(c) { c.style.transform = "translateX(" + d + "px)"; }); }
    function resetSelDrag() {
      selDragEls.forEach(function(c) {
        c.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
        c.style.transform = "";
        setTimeout(function() { if (c.style.transform === "") c.style.transition = ""; }, 360);
      });
      selDragEls = []; selDragStarted = false;
    }
    function setStackDx(d) { if (isStackTopWrap && stackEl && stackEl.classList.contains("collapsed")) stackEl.style.setProperty("--stack-dx", d + "px"); }
    function stackSelectTargets() {
      if (!stackEl) return [{ idx: idx, card: card }];
      var out = [];
      var wraps = stackEl.classList.contains("expanded") ? [wrap] : stackEl.querySelectorAll(".sw-wrap");
      wraps.forEach(function(w) {
        var c = w.querySelector(".card"); if (c) out.push({ idx: Number(w.dataset.idx), card: c });
      });
      return out.length ? out : [{ idx: idx, card: card }];
    }
    function applyActionFit(off) {
      var n = Math.max(0, Math.floor((Math.abs(off) - 8) / 60));
      if (leftAct) leftAct.querySelectorAll(".sw-btn").forEach(function(b, i) { b.classList.toggle("sw-nofit", off <= 8 || i >= n); });
      if (rightAct) {
        var arr = rightAct.querySelectorAll(".sw-btn");
        arr.forEach(function(b, i) { b.classList.toggle("sw-nofit", off >= -8 || (arr.length - i) > n); });
      }
    }
    function setCardOffset(off) {
      baseOffset = off; card.style.transform = "translateX(" + off + "px)";
      setStackDx(off);
      wrap.classList.toggle("sw-open-r", off > 8); wrap.classList.toggle("sw-open-l", off < -8);
      if (off !== 0) wrap.classList.remove("sw-closing");
      card.classList.toggle("sw-drag-left", off < -6);
      card.classList.toggle("sw-drag-right", off > 6);
      applyActionFit(off);
    }
    function clearHot() {
      hotAction = "";
      [leftAct, rightAct].forEach(function(cont) {
        if (!cont) return;
        cont.classList.remove("edge-hot");
        cont.style.removeProperty("--hot-w");
        cont.querySelectorAll(".sw-btn").forEach(function(b) { b.classList.remove("sw-hot", "sw-faded"); b.style.removeProperty("--hot-w"); b.style.opacity = ""; });
      });
      if (edgeL) edgeL.style.removeProperty("--hot-w");
      if (edgeR) edgeR.style.removeProperty("--hot-w");
    }
    function setHot(side, action, amount) {
      var btn = side < 0 ? edgeL : edgeR;
      var actCont = side < 0 ? rightAct : leftAct;
      if (!btn || !actCont) return;
      if (hotAction !== action) {
        clearHot(); hotAction = action;
        btn.classList.add("sw-hot"); actCont.classList.add("edge-hot");
      }
      if (!btn._baseW) btn._baseW = parseFloat(getComputedStyle(btn).width) || 60;
      var baseW = btn._baseW;
      var allBtns = Array.prototype.slice.call(actCont.querySelectorAll(".sw-btn"));
      var others = allBtns.filter(function(b) { return b !== btn; });
      var totalAvail = Math.max(0, amount);
      var extra = totalAvail - allBtns.length * baseW;
      var maxW = Math.max(baseW, wrap.offsetWidth - 16);
      var w, collapseOthers = false;
      if (extra <= 0) {
        w = baseW;
        others.forEach(function(b) { b.classList.remove("sw-faded"); b.style.opacity = ""; });
      } else if (extra < baseW) {
        w = Math.min(baseW * 2, baseW + extra);
        var op = Math.max(0.28, 1 - (extra / baseW) * 0.72);
        others.forEach(function(b) { b.classList.add("sw-faded"); b.style.opacity = String(op); });
      } else {
        collapseOthers = true;
        w = Math.min(maxW, Math.max(baseW * 2, totalAvail));
        others.forEach(function(b) { b.classList.remove("sw-faded"); b.style.opacity = ""; });
      }
      actCont.classList.toggle("edge-collapse", collapseOthers);
      btn.style.setProperty("--hot-w", Math.round(w) + "px");
      if (btn.classList.contains("tcal-card")) {}
    }
    wrap._resetOffset = function() {
      clearTimeout(lpTimer); clearTimeout(pressTimer); clearHot(); resetSelDrag();
      mdStopSelectionAutoScroll();
      card.classList.remove("sw-dragging", "sel-pressing", "sw-drag-left", "sw-drag-right");
      if (stackEl && isStackTopWrap) stackEl.classList.remove("stack-swiping");
      if (baseOffset !== 0) {
        wrap.classList.add("sw-closing");
        card.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
        setCardOffset(0);
      } else setStackDx(0);
    };
    function paintMarquee(x, y) {
      if (!paintAnchorRect) return;
      var pad = 24;
      var left = Math.min(paintAnchorRect.left, x - pad), right = Math.max(paintAnchorRect.right, x + pad);
      var top = Math.min(paintAnchorRect.top, y - pad), bottom = Math.max(paintAnchorRect.bottom, y + pad);
      var groups = {}, gOrder = [];
      document.querySelectorAll('.sw-wrap[data-tab="' + tab + '"]').forEach(function(w) {
        if (w.classList.contains("removing")) return;
        var wi = Number(w.dataset.idx), c = w.querySelector(".card"); if (!c) return;
        var st = w.closest(".card-stack");
        var collapsedGroup = st && st.classList.contains("collapsed");
        var gk = collapsedGroup ? (st.getAttribute("data-stack-key") || ("st_" + tab + "_" + wi)) : ("i_" + wi);
        if (!groups[gk]) { groups[gk] = []; gOrder.push(gk); }
        var r = c.getBoundingClientRect();
        var inter = !(r.bottom < top || r.top > bottom || r.right < left || r.left > right);
        groups[gk].push({ i: wi, c: c, inter: inter });
      });
      var changed = false;
      gOrder.forEach(function(gk) {
        var arr = groups[gk], any = arr.some(function(o) { return o.inter; });
        arr.forEach(function(o) {
          var desire = any ? paintState : (paintOrig ? paintOrig.has(o.i) : false);
          var has = selectedSet.has(o.i);
          if (desire && !has) { selectedSet.add(o.i); o.c.classList.add("selected"); changed = true; }
          else if (!desire && has) { selectedSet.delete(o.i); o.c.classList.remove("selected"); changed = true; }
        });
      });
      if (changed) updateSelBar();
    }
    card.addEventListener("pointerdown", function(e) {
      if (document.body.classList.contains("tcal-dragging") || tcalDrag) return;
      if (edgeNavPid !== null && e.pointerId === edgeNavPid) return;
      if (card.classList.contains("sw-result") || e.target.closest(".sw-undo")) return;
      if (e.target.closest(".today-task-check") || e.target.closest(".today-rem-bell") || e.target.closest(".rem-pill-btn")) return;
      if (e.target.tagName === "A" || e.target.closest(".sw-btn") || e.target.closest(".link-pill")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (stackEl && isStackTopWrap && stackEl.classList.contains("expanded")) {
        var rExp = card.getBoundingClientRect();
        if (!document.body.classList.contains("select-mode") && !selectedSet.size && e.clientX >= rExp.right - 46 && e.clientY >= rExp.top && e.clientY <= rExp.bottom) {
          e.preventDefault(); e.stopPropagation();
          setStackExpanded(stackEl.getAttribute("data-stack-key") || "", false);
          suppressClickUntil = Date.now() + 250;
          if (navigator.vibrate) navigator.vibrate(6);
          return;
        }
      }
      sx = e.clientX; sy = e.clientY; lastY = e.clientY; curX = e.clientX; curY = e.clientY; dx = baseOffset; startOffset = baseOffset;
      resetSelDrag();
      lastMoveT = (window.performance && performance.now) ? performance.now() : Date.now(); lastMoveX = e.clientX; vx = 0;
      mdStopSelectionAutoScroll();
      groupStack = (stackEl && isStackTopWrap && stackEl.classList.contains("collapsed")) ? stackEl : null;
      dragging = false; moved = false; lpFired = false; clearHot();
      swipeSide = baseOffset > 0 ? 1 : (baseOffset < 0 ? -1 : 0);
      clearTimeout(lpTimer); clearTimeout(pressTimer);
      var downPid = e.pointerId;
      if (baseOffset === 0) {
        if (schedTaskWrap) {
          lpTimer = setTimeout(function() {
            if (baseOffset !== 0 || dragging || tcalDrag) return;
            clearTimeout(pressTimer);
            card.classList.remove("sel-pressing");
            if (tcalDragStart(wrap, card, sx, sy, downPid)) lpFired = true;
          }, 420);
        } else {
        if (selectedSet.size === 0) {
          pressTimer = setTimeout(function() {
            if (dragging || lpFired || baseOffset !== 0 || selectedSet.size > 0) return;
            card.classList.add("sel-pressing");
          }, 220);
        }
        lpTimer = setTimeout(function() {
          if (baseOffset !== 0 || dragging) return;
          clearTimeout(pressTimer);
          card.classList.remove("sel-pressing");
          lpFired = true;
          if (navigator.vibrate) navigator.vibrate(25);
          var selTargets = stackSelectTargets();
          paintOrig = new Set(selectedSet);
          var __cr = card.getBoundingClientRect();
          paintAnchorRect = { left: __cr.left, right: __cr.right, top: __cr.top, bottom: __cr.bottom };
          paintState = !selTargets.every(function(t) { return selectedSet.has(t.idx); });
          selTargets.forEach(function(t) {
            if (paintState) { selectedSet.add(t.idx); t.card.classList.add("selected"); }
            else { selectedSet.delete(t.idx); t.card.classList.remove("selected"); }
          });
          updateSelBar();
          mdStartSelectionAutoScroll(card, function() { return { x: curX, y: curY }; }, function() { paintMarquee(curX, curY); }, function(dy) { if (paintAnchorRect) { paintAnchorRect.top -= dy; paintAnchorRect.bottom -= dy; } });
          if (window.getSelection) { try { window.getSelection().removeAllRanges(); } catch (err) {} }
        }, 480);
        }
      }
    });
    card.addEventListener("pointermove", function(e) {
      if (document.body.classList.contains("tcal-dragging") || tcalDrag) return;
      if (sx === 0 && sy === 0) return;
      curX = e.clientX; curY = e.clientY;
      var __mt = (window.performance && performance.now) ? performance.now() : Date.now();
      if (lastMoveT) { var __dt = Math.max(1, __mt - lastMoveT); vx = (e.clientX - lastMoveX) / __dt; }
      lastMoveT = __mt; lastMoveX = e.clientX;
      if (lpFired) {
        if (e.cancelable) e.preventDefault();
        paintMarquee(e.clientX, e.clientY);
        lastY = e.clientY;
        return;
      }
      var mx = e.clientX - sx, my = e.clientY - sy;
      var threshold = baseOffset !== 0 ? 2 : 11;
      if (!dragging && (Math.abs(mx) > 10 || Math.abs(my) > 10)) {
        if (Math.abs(my) > 8 || Math.abs(mx) > 8) moved = true;
        clearTimeout(lpTimer); clearTimeout(pressTimer);
        card.classList.remove("sel-pressing");
      }
      if (!dragging && Math.abs(mx) > threshold && (baseOffset !== 0 || Math.abs(mx) > Math.abs(my) * 1.1)) {
        dragging = true; clearTimeout(lpTimer); clearTimeout(pressTimer);
        window.__mdTouchAxis = "h";
        card.classList.remove("sel-pressing");
        card.style.transition = "none";
        if (groupStack) groupStack.classList.add("stack-swiping");
        card.classList.add("sw-dragging");
        if (swipeSide === 0) swipeSide = mx > 0 ? 1 : -1;
        selDragStarted = true; collectSelDrag();
      }
      if (dragging) {
        if (e.cancelable) e.preventDefault();
        var rawNext = baseOffset + mx;
        if (swipeSide === 1 && rawNext < 0) rawNext = 0;
        if (swipeSide === -1 && rawNext > 0) rawNext = 0;
        var maxDrag = Math.max(openShift, wrap.offsetWidth - 12);
        dx = Math.max(-maxDrag, Math.min(maxDrag, rawNext));
        card.style.transform = "translateX(" + dx + "px)";
        if (selDragStarted) applySelDrag(dx);
        setStackDx(dx);
        wrap.classList.toggle("sw-open-r", dx > 8); wrap.classList.toggle("sw-open-l", dx < -8);
        card.classList.toggle("sw-drag-left", dx < -6); card.classList.toggle("sw-drag-right", dx > 6);
        applyActionFit(dx);
        var movingBack = startOffset !== 0 && ((startOffset > 0 && dx < startOffset - 2) || (startOffset < 0 && dx > startOffset + 2));
        wrap.classList.toggle("sw-closing", movingBack);
        var todaySwipe = wrap.classList.contains("today-swipe");
        if (swipeSide === -1 && rawNext < -openShift - 0.5) {
          setHot(-1, tab === "All" ? (todaySwipe ? "cancel" : "postpone") : tab === "Notes" ? "delNote" : tab === "Vacations" ? "cancelVac" : tab === "Buy" ? "reschedBuy" : "reschedExp", Math.abs(dx) - 16);
        } else if (swipeSide === 1 && rawNext > openShift + 0.5) {
          setHot(1, tab === "All" ? (todaySwipe ? "reschedToday" : "done") : tab === "Notes" ? "toTask" : tab === "Vacations" ? "approveVac" : tab === "Buy" ? "buyDone" : "copyExp", Math.abs(dx) - 16);
        } else { clearHot(); }
      }
    });
    function endGesture(e) {
      clearTimeout(lpTimer); clearTimeout(pressTimer);
      mdStopSelectionAutoScroll();
      card.classList.remove("sw-dragging", "sel-pressing");
      if (document.body.classList.contains("tcal-dragging") || tcalDrag || Date.now() < tcalDragSuppressUntil) {
        sx = 0; sy = 0; dragging = false; moved = false; lpFired = false; clearHot();
        return;
      }
      if (window.__stackTouchUntil && Date.now() < window.__stackTouchUntil) {
        sx = 0; sy = 0; dragging = false; moved = false; lpFired = false; clearHot();
        card.style.transition = ""; card.style.transform = ""; return;
      }
      if (card.classList.contains("sw-result")) { sx = 0; sy = 0; dragging = false; return; }
      if (lpFired) {
        lpFired = false; sx = 0; sy = 0; dragging = false;
        suppressClickUntil = Date.now() + 450;
        return;
      }
      if (dragging) {
        if (groupStack) groupStack.classList.remove("stack-swiping");
        card.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
        if (hotAction) {
          var actToRun = hotAction;
          var todaySwipeAction = wrap.classList.contains("today-swipe");
          clearHot(); setCardOffset(0); resetSelDrag();
          if (e && e.cancelable) e.preventDefault();
          sx = 0; sy = 0; dragging = false; groupStack = null;
          if (todaySwipeAction && actToRun === "cancel") actToRun = "cancelToday";
          execSwipe(actToRun, idx, null, wrap);
          return;
        }
        clearHot();
        var isFlingLeft = vx < -0.48, isFlingRight = vx > 0.48;
        if (startOffset !== 0) {
          var reversed = startOffset > 0 ? (dx < startOffset - 5 || (isFlingLeft && dx <= startOffset)) : (dx > startOffset + 5 || (isFlingRight && dx >= startOffset));
          setCardOffset(reversed ? 0 : startOffset);
        } else if (dx <= -42 || (isFlingLeft && dx <= -14)) { setCardOffset(-openShift); }
        else if (dx >= 42 || (isFlingRight && dx >= 14)) { setCardOffset(openShift); }
        else { setCardOffset(0); }
        resetSelDrag();
      } else if (!lpFired && sx !== 0) {
        if (baseOffset !== 0) {
          card.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
          setCardOffset(0);
          setStackDx(0);
        } else if (moved || Date.now() - lastListScrollTs < 350) {
          if (e) { if (e.cancelable) e.preventDefault(); }
        } else if (selectedSet.size > 0) { toggleSelectWrap(wrap, idx, card); suppressClickUntil = Date.now() + 450; }
        else {
          if (e) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
          var stCol = wrap.closest(".card-stack.collapsed");
          if (schedTaskWrap && schedTaskWrap.classList.contains("tcal-overlap") && !schedTaskWrap.classList.contains("tcal-focused")) {
            focusTcalWrap(schedTaskWrap);
            suppressClickUntil = Date.now() + 280;
            sx = 0; sy = 0; dragging = false; moved = false; vx = 0;
            return;
          }
          if (stCol && isStackTopWrap) {
            setStackExpanded(stCol.getAttribute("data-stack-key") || "", true);
          } else if (tab === "Expenses") openExpenseDoc(idx, false);
          else if (tab === "Buy") openBuyList(idx, false);
          else openEdit(tab, idx);
        }
      }
      card.classList.remove("sw-drag-left", "sw-drag-right");
      groupStack = null;
      sx = 0; sy = 0; dragging = false; moved = false; vx = 0;
    }
    card.addEventListener("pointerup", endGesture);
    card.addEventListener("pointercancel", function() {
      clearTimeout(lpTimer); clearTimeout(pressTimer); clearHot(); sx = 0; sy = 0; dragging = false; moved = false; lpFired = false;
      if (document.body.classList.contains("tcal-dragging") || tcalDrag) return;
      mdStopSelectionAutoScroll();
      card.classList.remove("sw-dragging", "sel-pressing", "sw-drag-left", "sw-drag-right");
      if (groupStack) groupStack.classList.remove("stack-swiping");
      card.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
      setCardOffset(0); resetSelDrag(); groupStack = null;
    });
    wrap.addEventListener("click", function(e) {
      if (e.target !== wrap) return;
      if (Date.now() < suppressClickUntil) return;
      var st = wrap.closest(".card-stack"); if (!st || !isStackTopWrap) return;
      e.preventDefault(); e.stopPropagation();
      setStackExpanded(st.getAttribute("data-stack-key") || "", !st.classList.contains("expanded"));
    });
    card.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    card.addEventListener("selectstart", function(e) { e.preventDefault(); });
    card.addEventListener("dragstart", function(e) { e.preventDefault(); });
    applyActionFit(0);
  });
  (root || document).querySelectorAll(".card-stack").forEach(function(st) {
    if (st._stkTapBound) return; st._stkTapBound = true;
    st.addEventListener("click", function(e) {
      if (e.target !== st && !e.target.classList.contains("stack-body")) return;
      if (Date.now() < suppressClickUntil) return;
      if (!st.classList.contains("collapsed")) return;
      e.preventDefault(); e.stopPropagation();
      setStackExpanded(st.getAttribute("data-stack-key") || "", true);
    });
  });
}
function getOpenSwipeWrap() { return document.querySelector(".sw-wrap.sw-open-l, .sw-wrap.sw-open-r"); }
document.addEventListener("pointerdown", function(e) {
  if (e.target && e.target.closest && e.target.closest("#askOv")) return;
  var advOpen = document.querySelector("#advPanel.open");
  if (advOpen) {
    var at = e.target;
    var inAdv = at && at.closest && (at.closest(".adv-panel") || at.closest(".adv-toggle") || at.closest(".adv-bar") || at.closest(".m-foot") || at.closest(".m-head .close-round") || at.closest(".m-head .icon-btn"));
    if (!inAdv) {
      toggleAdvPanel(false);
      suppressClickUntil = Date.now() + 320;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      return;
    }
  }
  var pp = document.getElementById("pagePicker");
  if (pp && pp.classList.contains("show") && !e.target.closest("#pagePicker")) {
    closePageChooser(); suppressClickUntil = Date.now() + 400;
    if (e.cancelable) e.preventDefault(); e.stopPropagation(); return;
  }
  var openSel = document.querySelector(".csel.open");
  if (openSel && !e.target.closest(".csel.open")) {
    openSel.classList.remove("open", "drop-up"); suppressClickUntil = Date.now() + 400;
    if (e.cancelable) e.preventDefault(); e.stopPropagation(); return;
  }
  var ow = getOpenSwipeWrap();
  if (ow) {
    var targetWrap = e.target.closest ? e.target.closest(".sw-wrap") : null;
    var inSame = targetWrap === ow;
    var onBtn = inSame && e.target.closest(".sw-btn");
    var onCardDrag = inSame && e.target.closest(".card") && !e.target.closest("a");
    if (!onBtn && !onCardDrag) {
      closeAllSwipes(); suppressClickUntil = Date.now() + 400;
      if (e.cancelable) e.preventDefault(); e.stopPropagation();
    }
  }
  var oer = document.querySelector(".exp-row-wrap.sw-open-l, .exp-row-wrap.sw-open-r");
  if (oer && !(e.target.closest && e.target.closest(".exp-row-wrap.sw-open-l, .exp-row-wrap.sw-open-r"))) closeAllExpRowSwipes();
}, true);
document.addEventListener("click", function(e) {
  if (Date.now() < suppressClickUntil) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener("keydown", function(e) {
  if (e.key !== "Escape" && e.key !== "Esc") return;
  var shr = document.getElementById("shareOv");
  if (shr && shr.classList.contains("show")) { closeShareModal(); e.preventDefault(); return; }
  var ask = document.getElementById("askOv");
  if (ask && ask.classList.contains("show")) { closeAsk(); e.preventDefault(); return; }
  var openSel = document.querySelector(".csel.open");
  if (openSel) {
    openSel.classList.remove("open", "drop-up"); suppressClickUntil = Date.now() + 250;
    e.preventDefault(); return;
  }
  var pp = document.getElementById("pagePicker");
  if (pp && pp.classList.contains("show")) { closePageChooser(); e.preventDefault(); return; }
  var ov = document.getElementById("mOv");
  if (ov && ov.classList.contains("show")) {
    var adv = document.getElementById("advPanel");
    if (adv && adv.classList.contains("open")) { toggleAdvPanel(false); e.preventDefault(); return; }
    attemptCloseModal(); e.preventDefault(); return;
  }
  if (getOpenSwipeWrap()) { closeAllSwipes(); e.preventDefault(); }
}, true);
function autoListRegex() { return /^(\s*)(\d+)\.(\s+|$)(.*)$/; }
function setTextareaCaret(el, pos) { try { el.selectionStart = el.selectionEnd = pos; } catch (e) {} }
document.addEventListener("keydown", function(e) {
  if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  var el = e.target;
  if (!el || el.tagName !== "TEXTAREA" || el.readOnly || el.disabled) return;
  var val = el.value || "", start = el.selectionStart, end = el.selectionEnd;
  if (typeof start !== "number" || start !== end) return;
  var lineStart = val.lastIndexOf("\n", start - 1) + 1;
  var lineEnd = val.indexOf("\n", start); if (lineEnd === -1) lineEnd = val.length;
  var line = val.slice(lineStart, lineEnd);
  var re = autoListRegex();
  var mm = re.exec(line);
  if (!mm) return;
  var indent = mm[1], num = parseInt(mm[2], 10), markerSpace = mm[3] || " ", content = mm[4];
  var contentStartAbs = lineStart + line.length - content.length;
  if (start < contentStartAbs) return;
  if (content.trim() === "") {
    e.preventDefault();
    el.value = val.slice(0, lineStart) + val.slice(lineEnd);
    setTextareaCaret(el, lineStart);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  e.preventDefault();
  var posInLine = start - lineStart;
  var afterContent = line.slice(posInLine).replace(/^\s+/, "");
  var lines = val.split("\n");
  var lineIdx = val.slice(0, lineStart).split("\n").length - 1;
  lines[lineIdx] = line.slice(0, posInLine);
  lines.splice(lineIdx + 1, 0, indent + (num + 1) + "." + markerSpace + afterContent);
  var sIdx = lineIdx;
  while (sIdx > 0 && re.test(lines[sIdx - 1])) sIdx--;
  var eIdx = lineIdx + 1;
  while (eIdx + 1 < lines.length && re.test(lines[eIdx + 1])) eIdx++;
  var firstM = re.exec(lines[sIdx]);
  var counter = firstM ? parseInt(firstM[2], 10) : 1;
  for (var k = sIdx; k <= eIdx; k++) {
    var m2 = re.exec(lines[k]);
    if (!m2) break;
    lines[k] = m2[1] + counter + "." + markerSpace + m2[4];
    counter++;
  }
  var inserted = lines[lineIdx + 1];
  var newVal = lines.join("\n");
  el.value = newVal;
  var lineAbs = lines.slice(0, lineIdx + 1).join("\n").length + 1;
  var caret = lineAbs + (inserted.length - afterContent.length);
  setTextareaCaret(el, caret);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, true);
var pendingSwipes = [], pendingSwipeSeq = 0, pendingRenderDeferred = false;
function applySwipeProps(kind, item, isDelete, props) {
  if (!item) return null;
  var prev = {};
  Object.keys(props).forEach(function(k) { prev[k] = item[k]; item[k] = props[k]; });
  return { kind: kind, item: item, isDelete: !!isDelete, prev: prev };
}
function pendingLeft(rec) {
  return Math.max(0, Math.ceil((3000 - (Date.now() - rec.startedAt)) / 1000));
}
function pendingWrapFor(tabAt, i, scope) {
  var sel = '.sw-wrap[data-tab="' + tabAt + '"][data-idx="' + i + '"]';
  if (scope === "tcal") sel = ".tcal-day " + sel;
  else if (scope === "today") sel = ".today-bento " + sel;
  return document.querySelector(sel);
}
function pendingWrapForRec(rec, pos, i) {
  var uid = rec && rec.uids && rec.uids[pos];
  if (uid) {
    var sel = '.sw-wrap[data-tab="' + rec.tabAt + '"][data-uid="' + String(uid).replace(/"/g, '\\"') + '"]';
    if (rec.scope === "tcal") sel = ".tcal-day " + sel;
    else if (rec.scope === "today") sel = ".today-bento " + sel;
    var w = document.querySelector(sel);
    if (w) return w;
  }
  return pendingWrapFor(rec.tabAt, i, rec.scope);
}
function paintPendingRow(rec, i, fresh, pos) {
  var w = (pos !== undefined && rec.uids) ? pendingWrapForRec(rec, pos, i) : pendingWrapFor(rec.tabAt, i, rec.scope);
  if (!w) return;
  if (rec.wraps.indexOf(w) === -1) rec.wraps.push(w);
  var c = w.querySelector(".card"); if (!c) return;
  w.classList.remove("sw-open-l", "sw-open-r", "sw-closing");
  c.classList.remove("selected", "sw-result-frozen");
  c.classList.add("sw-result");
  var elapsed = fresh ? 0 : Math.max(0, Date.now() - rec.startedAt);
  var num = Math.max(0, Math.ceil((3000 - elapsed) / 1000));
  var okMark = rec.cls === "ok" ? '<span class="sw-ok-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 12.8 10.1 17.6 19 7.4"/></svg></span>' : "";
  c.innerHTML = okMark + '<div class="sw-result-txt ' + rec.cls + '">' + esc(rec.msg) + '</div>' +
    '<button type="button" class="sw-undo" onclick="undoPendingSwipe(' + rec.id + ',event)" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()" title="Отменить действие" aria-label="Отменить действие в течение 3 секунд">' +
    '<svg class="sw-undo-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="sw-undo-track" cx="20" cy="20" r="17"/><circle class="sw-undo-prog" cx="20" cy="20" r="17"/></svg><span class="sw-undo-num">' + num + '</span></button>';
  if (!fresh) {
    var prog = c.querySelector(".sw-undo-prog");
    if (prog) prog.style.animationDelay = "-" + Math.min(3000, elapsed) + "ms";
  }
}
function restorePendingRows() {
  if (typeof pendingSwipes === "undefined" || !pendingSwipes.length) return;
  pendingSwipes.forEach(function(rec) {
    if (rec.done) return;
    var recOnTab = rec.tabAt === currentTab || (currentTab === "Today" && (rec.tabAt === "All" || rec.tabAt === "Buy"));
    if (!recOnTab) return;
    rec.wraps = [];
    rec.targets.forEach(function(i, pos) { paintPendingRow(rec, i, false, pos); });
  });
}
function mdAttrEsc(s) { return String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/"/g, '\\"'); }
function mdFindStackByKey(host, key) {
  if (!host) return null;
  var arr = host.querySelectorAll(".card-stack");
  for (var i = 0; i < arr.length; i++) if (arr[i].getAttribute("data-stack-key") === key) return arr[i];
  return null;
}
function mdMakeStack(grid, key) {
  var st = document.createElement("div");
  st.className = "card-stack expanded stack-n1";
  st.setAttribute("data-stack-key", key);
  var body = document.createElement("div"); body.className = "stack-body";
  st.appendChild(body);
  grid.appendChild(st);
  return st;
}
function mdSoftRefreshAfterCommit() {
  try {
    if (typeof saveUiTransition === "function") saveUiTransition();
    else renderCurrentTab();
  } catch (e) { try { renderCurrentTab(); } catch (e2) {} }
}
function mdRelocateAllCardDom(w, ch) {
  var it = ch && ch.item; if (!w || !it) return true;
  var prev = ch.prev || {};
  var oldDt = parseRuDate(prev.ДатаВыполнения !== undefined ? prev.ДатаВыполнения : it.ДатаВыполнения);
  var newDt = parseRuDate(it.ДатаВыполнения);
  var oldSt = prev.СтатусДела !== undefined ? prev.СтатусДела : it.СтатусДела;
  var newSt = it.СтатусДела;
  var oldEmp = String((prev.Исполнитель !== undefined ? prev.Исполнитель : it.Исполнитель) || "Без сотрудника").trim();
  var emp = String(it.Исполнитель || "Без сотрудника").trim();
  var oldCat = String((prev.Категория !== undefined ? prev.Категория : it.Категория) || "").trim() || "Без категории";
  var cat = String(it.Категория || "").trim() || "Без категории";
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  function gkey(d, st) {
    if (!d) return "nodate";
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var active = st !== "Выполнено" && st !== "Отменено";
    if (d0 < t0 && active) return "overdue";
    return toInD(d);
  }
  var oldGk = gkey(oldDt, oldSt), gk = gkey(newDt, newSt);
  if (oldGk === gk && oldEmp === emp && oldCat === cat) return true;
  var area = document.getElementById("contentArea"); if (!area) return false;
  var dateWrap = null, dws = area.querySelectorAll(".grp-date-wrap[data-gk]");
  for (var i = 0; i < dws.length; i++) if (dws[i].getAttribute("data-gk") === gk) { dateWrap = dws[i]; break; }
  if (!dateWrap) return false;
  var oldDateWrap = w.closest ? w.closest(".grp-date-wrap") : null;
  var oldEmpWrap = w.closest ? w.closest(".grp-emp-wrap") : null;
  var oldStack = w.closest ? w.closest(".card-stack") : null;
  var empWrap = null, ews = dateWrap.querySelectorAll(".grp-emp-wrap");
  for (var j = 0; j < ews.length; j++) if ((ews[j].getAttribute("data-emp") || "") === emp) { empWrap = ews[j]; break; }
  if (!empWrap) {
    var hostEmp = null, bodyEl = dateWrap.children[1];
    hostEmp = bodyEl ? bodyEl.querySelector(".grp-body-in") : null;
    if (!hostEmp) return false;
    empWrap = document.createElement("div");
    empWrap.className = "grp-emp-wrap";
    empWrap.setAttribute("data-emp", emp);
    var ek = "e:" + gk + ":" + emp;
    empWrap.innerHTML = '<div class="grp-emp" onclick="toggleGroupCollapse(\'' + esc(ek).replace(/'/g, "\\'") + '\',this)"><span>' + esc(emp) + '</span></div><div class="grp-body"><div class="grp-body-in"><div class="grid"></div></div></div>';
    hostEmp.appendChild(empWrap);
  }
  var grid = empWrap.querySelector(".grp-body .grp-body-in .grid");
  if (!grid) return false;
  var stackKey = "All|" + gk + "|" + emp + "|" + cat;
  var stack = mdFindStackByKey(grid, stackKey);
  if (!stack) stack = mdMakeStack(grid, stackKey);
  var body = stack.querySelector(".stack-body") || stack;
  body.appendChild(w);
  if (oldStack && oldStack !== stack) {
    var ob = oldStack.querySelector(".stack-body");
    if (ob && !ob.querySelector(".sw-wrap")) oldStack.remove();
  }
  if (oldEmpWrap && oldEmpWrap !== empWrap && !oldEmpWrap.querySelector(".sw-wrap")) oldEmpWrap.remove();
  if (oldDateWrap && oldDateWrap !== dateWrap) {
    if (!oldDateWrap.querySelector(".sw-wrap")) oldDateWrap.remove();
    else {
      var oc = oldDateWrap.querySelector(".grp-date-count");
      if (oc) oc.textContent = String(oldDateWrap.querySelectorAll(".sw-wrap").length);
    }
  }
  var nc = dateWrap.querySelector(".grp-date-count");
  if (nc) nc.textContent = String(dateWrap.querySelectorAll(".sw-wrap").length);
  return true;
}
function mdRelocateBuyCardDom(w, ch) {
  var it = ch && ch.item; if (!w || !it) return true;
  var prev = ch.prev || {};
  var oldD = parseRuDate(prev.Дата !== undefined ? prev.Дата : it.Дата);
  var newD = parseRuDate(it.Дата);
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  function secKey(d) {
    if (!d) return "general";
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return d0 === t0 ? "today" : (d0 > t0 ? "future" : "past");
  }
  var oldSec = secKey(oldD), newSec = secKey(newD);
  var oldDk = oldD ? toInD(oldD) : "nodate", newDk = newD ? toInD(newD) : "nodate";
  if (oldSec === newSec && oldDk === newDk) return true;
  var sec = null, sel = newSec === "today" ? "#contentArea .buy-today" : newSec === "future" ? "#contentArea section.exp-future" : newSec === "past" ? "#contentArea section.exp-past" : "#contentArea section.exp-general";
  sec = document.querySelector(sel);
  if (!sec) return false;
  var grid = sec.querySelector(".exp-today-grid") || sec.querySelector(".grid");
  if (!grid) return false;
  var oldStack = w.closest ? w.closest(".card-stack") : null;
  var oldSecEl = w.closest ? w.closest("section") : null;
  var stackKey = "Buy|day|" + newDk;
  var stack = mdFindStackByKey(grid, stackKey);
  if (!stack) stack = mdMakeStack(grid, stackKey);
  (stack.querySelector(".stack-body") || stack).appendChild(w);
  if (oldStack && oldStack !== stack) {
    var ob = oldStack.querySelector(".stack-body");
    if (ob && !ob.querySelector(".sw-wrap")) oldStack.remove();
  }
  var todaySec = document.querySelector("#contentArea .buy-today .exp-rows-cnt");
  if (todaySec) { var tb = document.querySelector("#contentArea .buy-today"); todaySec.textContent = String(tb ? tb.querySelectorAll(".sw-wrap").length : 0); }
  var secs = document.querySelectorAll("#contentArea section.exp-group");
  for (var s = 0; s < secs.length; s++) {
    var c = secs[s].querySelector(".grp-date-wrap .exp-group-count");
    if (c) c.textContent = String(secs[s].querySelectorAll(".sw-wrap").length);
  }
  if (oldSecEl && oldSecEl !== sec && oldSecEl.classList.contains("buy-today")) {
    var ts = oldSecEl.querySelector(".exp-rows-cnt");
    if (ts) ts.textContent = String(oldSecEl.querySelectorAll(".sw-wrap").length);
  }
  return true;
}
function mdRelocateTodayCardDom(w, ch) {
  var it = ch && ch.item; if (!w || !it) return true;
  var now = getTZNow(), tKey = todayKeyOf(now);
  var d = parseRuDate(it.ДатаВыполнения), dk = d ? todayKeyOf(d) : "";
  var dayEl = w.closest ? w.closest(".tcal-day") : null;
  if (dayEl) {
    var oldKey = dayEl.getAttribute("data-day") || "";
    if (!d || dk !== oldKey) {
      var cnt = dayEl.querySelector(".tcal-date .grp-date-count");
      w.remove();
      if (cnt) cnt.textContent = String(Math.max(0, (parseInt(cnt.textContent, 10) || 1) - 1));
      return true;
    }
    var sb = tcalSchedBounds(), hh = TCAL_HOUR_H, lane = dayEl.querySelector(".tcal-lane");
    var laneH = lane ? lane.offsetHeight : (sb.to - sb.from) * hh;
    var mins = d.getHours() * 60 + d.getMinutes();
    var top = tcalMinsTop(mins, sb.from, hh, laneH);
    if (w.parentNode && w.parentNode.classList && w.parentNode.classList.contains("tcal-task-wrap")) w.parentNode.style.top = top + "px";
    var tmEl = w.querySelector(".tcal-task-time");
    if (tmEl) tmEl.textContent = pad2(d.getHours()) + ":" + pad2(d.getMinutes());
    return true;
  }
  var dVal = d ? todayKeyOf(d) : "";
  if (dVal !== tKey) {
    var bento = w.closest ? w.closest(".bento-tasks") : null;
    w.remove();
    if (bento) {
      var badge = bento.querySelector(".bento-badge");
      if (badge) {
        var left = Math.max(0, (parseInt(badge.textContent, 10) || 1) - 1);
        if (left > 0) badge.textContent = String(left); else badge.remove();
      }
    }
    return true;
  }
  return true;
}
function mdRelocateCommittedCard(rec, ch, w) {
  if (!ch || !ch.item || !w || !w.isConnected) return true;
  if (rec.tabAt === "All") {
    if (currentTab === "Today") return mdRelocateTodayCardDom(w, ch);
    if (currentTab === "All") return mdRelocateAllCardDom(w, ch);
    return true;
  }
  if (rec.tabAt === "Buy") {
    if (currentTab === "Buy") return mdRelocateBuyCardDom(w, ch);
    return true;
  }
  if (rec.tabAt === "Expenses" && currentTab === "Expenses") return false;
  return true;
}
function commitPendingSwipe(rec) {
  if (!rec || rec.done) return;
  rec.done = true;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  pendingSwipes = pendingSwipes.filter(function(r) { return r !== rec; });
  saveSt();
  rec.changes.forEach(function(ch) {
    if (!ch || !ch.item) return;
    if (ch.kind === "All") queueSheetUpsert("All", ch.item);
    else if (ch.kind === "Notes" && ch.isDelete) queueSheetDelete("Notes", ch.item);
    else if (ch.kind === "Vacations") queueSheetUpsert("Vacations", ch.item);
    else if (ch.kind === "Expenses") queueSheetUpsert("Expenses", ch.item);
    else if (ch.kind === "Buy") queueSheetUpsert("Buy", ch.item);
  });
  var onToday = currentTab === "Today" && (rec.tabAt === "All" || rec.tabAt === "Buy");
  if (currentTab !== rec.tabAt && !onToday) return;
  if (document.body.classList.contains("modal-open")) { pendingRenderDeferred = true; return; }
  var sk = "";
  (rec.wraps || []).forEach(function(w) { if (sk) return; var st = w && w.closest ? w.closest(".card-stack") : null; if (st) sk = st.getAttribute("data-stack-key") || ""; });
  if (!sk && rec.targets && rec.targets.length) {
    var tEl = pendingWrapFor(rec.tabAt, rec.targets[0], rec.scope);
    var tSt = tEl && tEl.closest ? tEl.closest(".card-stack") : null;
    if (tSt) sk = tSt.getAttribute("data-stack-key") || "";
  }
  if (sk) stackRiseKey = sk;
  if (rec.remove) {
    var wrapsToRemove = [];
    (rec.targets || []).forEach(function(i, pos) {
      var w = rec.uids ? pendingWrapForRec(rec, pos, i) : pendingWrapFor(rec.tabAt, i, rec.scope);
      if (w && w.isConnected && wrapsToRemove.indexOf(w) === -1) wrapsToRemove.push(w);
    });
    (rec.wraps || []).forEach(function(w) { if (w && w.isConnected && wrapsToRemove.indexOf(w) === -1) wrapsToRemove.push(w); });
    if (wrapsToRemove.length) {
      animateRemoveWraps(wrapsToRemove, function() {
        wrapsToRemove.forEach(function(w) { if (w && w.isConnected) w.remove(); });
      });
    }
  } else {
    restorePendingCards(rec, true);
    if (rec.changes && rec.changes.length) {
      var needFallback = false;
      (rec.targets || []).forEach(function(i, pos) {
        var w = rec.uids ? pendingWrapForRec(rec, pos, i) : pendingWrapFor(rec.tabAt, i, rec.scope);
        if (!w || !w.isConnected) return;
        var item = appData[rec.tabAt] && appData[rec.tabAt][i];
        var ch = null;
        for (var k = 0; k < rec.changes.length; k++) if (rec.changes[k] && rec.changes[k].item === item) { ch = rec.changes[k]; break; }
        if (!ch) ch = rec.changes[pos];
        if (!mdRelocateCommittedCard(rec, ch, w)) needFallback = true;
      });
      if (needFallback) mdSoftRefreshAfterCommit();
    }
  }
}
function restorePendingCards(rec, keepInPlace) {
  var any = false;
  rec.targets.forEach(function(i, pos) {
    var w = rec.uids ? pendingWrapForRec(rec, pos, i) : pendingWrapFor(rec.tabAt, i, rec.scope);
    if (!w || !w.isConnected) return;
    var c = w.querySelector(".card"); if (!c) return;
    var sv = rec.saved && rec.saved[i];
    if (!sv) return;
    w.classList.remove("sw-open-l", "sw-open-r", "sw-closing");
    c.className = sv.cls;
    c.innerHTML = sv.html;
    c.style.transform = ""; c.style.transition = "";
    if (keepInPlace && rec.changes && rec.changes.length) {
      rec.changes.forEach(function(ch) {
        if (!ch || !ch.item) return;
        if (rec.tabAt === "All" && ch.item.ДатаВыполнения) {
          var p1 = c.querySelector(".pills .c-red");
          if (p1) p1.textContent = fmtDate(ch.item.ДатаВыполнения, true);
        } else if (rec.tabAt === "Buy" && ch.item.Дата !== undefined) {
          var p2 = c.querySelector(".pills .pill");
          if (p2) p2.textContent = ch.item.Дата ? fmtDate(ch.item.Дата) : "Без даты";
        } else if (rec.tabAt === "Expenses" && ch.item.Дата) {
          var p3 = c.querySelector(".exp-date-pill span");
          if (p3) p3.textContent = fmtDateWithWeekday(ch.item.Дата);
        }
      });
    }
    c.classList.add("sw-restored");
    setTimeout(function() { c.classList.remove("sw-restored"); }, 260);
    any = true;
  });
  if (!any && !keepInPlace && (currentTab === rec.tabAt || (currentTab === "Today" && (rec.tabAt === "All" || rec.tabAt === "Buy"))) && !document.body.classList.contains("modal-open")) renderCurrentTab();
}
function undoPendingSwipe(id, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var rec = null;
  for (var i = 0; i < pendingSwipes.length; i++) if (pendingSwipes[i].id === id) { rec = pendingSwipes[i]; break; }
  if (!rec || rec.done) return;
  rec.done = true;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  pendingSwipes = pendingSwipes.filter(function(r) { return r !== rec; });
  rec.changes.forEach(function(ch) {
    Object.keys(ch.prev).forEach(function(k) { ch.item[k] = ch.prev[k]; });
    if (ch.rowDates) ch.rowDates.forEach(function(rd) { rd.r.ДатаФактическаяОплаты = rd.fact; rd.r.ДатаПлановаяОплаты = rd.plan; });
  });
  saveSt();
  suppressClickUntil = Date.now() + 350;
  if (typeof rec.onUndo === "function") { try { rec.onUndo(); } catch (e) {} }
  restorePendingCards(rec);
}
function showSwipeResultThen(targets, msg, cls, remove, tabAt, meta) {
  meta = meta || {};
  var rec = {
    id: ++pendingSwipeSeq, tabAt: tabAt, targets: targets.slice(), msg: msg, cls: cls,
    remove: !!remove, changes: meta.changes || [], scope: meta.scope || "", done: false, wraps: [], saved: {},
    onUndo: typeof meta.onUndo === "function" ? meta.onUndo : null,
    startedAt: Date.now(), timer: null, tick: null
  };
  rec.uids = targets.map(function(i) {
    var it = appData[tabAt] && appData[tabAt][i];
    return it ? String(it.Идентификатор || "") : "";
  });
  targets.forEach(function(i, pos) {
    var w = pendingWrapForRec(rec, pos, i);
    var c = w && w.querySelector(".card");
    if (c) rec.saved[i] = { html: c.innerHTML, cls: String(c.className || "").replace(/\bsw-result(-frozen)?\b/g, "").replace(/\bselected\b/g, "").replace(/\s+/g, " ").trim() };
  });
  pendingSwipes.push(rec);
  targets.forEach(function(i, pos) { paintPendingRow(rec, i, true, pos); });
  if (rec.cls === "ok" && typeof uxCelebrateFrom === "function") {
    try {
      var celW = pendingWrapFor(tabAt, targets[0] || 0, rec.scope);
      var cel = (celW && celW.querySelector(".card")) || document.getElementById("contentArea");
      uxCelebrateFrom(cel);
    } catch (e) {}
  }
  if (rec.tabAt === "All" && rec.targets.length) {
    var changedTask = appData.All && appData.All[rec.targets[0]];
    if (changedTask && rec.msg.indexOf("Выполнено") === 0 && typeof completeDailyTask === "function") completeDailyTask(changedTask.Идентификатор);
  }
  rec.tick = setInterval(function() {
    if (rec.done) return;
    var left = pendingLeft(rec);
    rec.wraps.forEach(function(w) {
      if (!w.isConnected) return;
      var num = w.querySelector(".sw-undo-num"); if (num) num.textContent = String(left);
    });
  }, 200);
  rec.timer = setTimeout(function() { commitPendingSwipe(rec); }, 3000);
}
function execSwipe(act, idx, ev, srcWrap) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  closeAllSwipes();
  srcWrap = srcWrap || (ev && ev.target && ev.target.closest ? ev.target.closest(".sw-wrap") : null);
  var srcTab = srcWrap && srcWrap.dataset ? srcWrap.dataset.tab : "";
  var srcScope = srcWrap && srcWrap.closest ? (srcWrap.closest(".tcal-day") ? "tcal" : (srcWrap.closest(".today-bento") ? "today" : "")) : "";
  var targets = swipeTargetsFor(idx, srcWrap);
  if (act === "resched") { openReschedModal(targets, "All", srcScope); return; }
  if (act === "reschedToday") { openReschedModal(targets, "All", srcScope); return; }
  if (act === "copyExp") { copyExpenseDocs(targets); return; }
  if (act === "reschedExp") { openReschedModal(targets, "Expenses", srcScope); return; }
  if (act === "copyBuy") { copyBuyList(idx); return; }
  if (act === "reschedBuy") { openReschedModal(targets, "Buy", srcScope); return; }
  var now = getTZNow();
  if (act === "toTask") {
    var created = [];
    targets.forEach(function(i) {
      var nt = appData.Notes[i]; if (!nt) return;
      var tz0 = getTZNow(), day0 = fmtRuDT(new Date(tz0.getFullYear(), tz0.getMonth(), tz0.getDate(), 0, 0, 0));
      var task = { Дата: fmtRuDT(tz0), ДатаВыполнения: day0, Категория: "Общее", Исполнитель: appSettings.defEmp || "", ТекстДела: String(nt.ТекстЗаписи || "").slice(0, 1000), Приоритет: "Средний", СтатусДела: "Не начато", Идентификатор: genUUID() };
      appData.All.unshift(task); created.push(task);
    });
    if (!created.length) return;
    clearSelection();
    saveSt();
    openEdit("All", 0, true);
    modalCtx.fromNotes = targets.slice();
    modalCtx.createdTasks = created;
    return;
  }
  var changes = [];
  targets.forEach(function(i) {
    var ch = null;
    if (act === "postpone") {
      var curTask = appData.All && appData.All[i];
      var origD = curTask ? parseRuDate(curTask.ДатаВыполнения) : null;
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), origD ? origD.getHours() : 0, origD ? origD.getMinutes() : 0, 0);
      if (now.getHours() >= 12) d.setDate(d.getDate() + 1);
      var oldEx = appData.All[i] ? appData.All[i].ДатаВыполнения : "";
      var oldEnd = appData.All[i] ? appData.All[i].ДатаОкончания : "";
      var newEx = fmtRuDT(d);
      var pp2 = { "ДатаВыполнения": newEx };
      if (oldEnd) pp2["ДатаОкончания"] = shiftTaskEndAfterDateChange(oldEx, oldEnd, newEx);
      ch = applySwipeProps("All", appData.All[i], false, pp2);
    } else if (act === "done" || act === "cancel") {
      var oldStDone = appData.All[i] ? appData.All[i].СтатусДела : "";
      ch = applySwipeProps("All", appData.All[i], false, { "СтатусДела": act === "done" ? "Выполнено" : "Отменено" });
      if (ch && act === "done" && oldStDone !== "Выполнено" && typeof spawnNextRecurringForTask === "function") { try { spawnNextRecurringForTask(ch.item); } catch (eR) {} }
    } else if (act === "delNote") {
      ch = applySwipeProps("Notes", appData.Notes[i], true, { "Удалена": true });
    } else if (act === "approveVac" || act === "cancelVac") {
      ch = applySwipeProps("Vacations", appData.Vacations[i], false, { "Статус": act === "approveVac" ? "Утвержден" : "Отменен" });
    } else if (act === "buyDone" || act === "buyCancel") {
      ch = applySwipeProps("Buy", appData.Buy[i], false, { "Статус": act === "buyDone" ? "Завершен" : "Отменен" });
    }
    if (ch) changes.push(ch);
  });
  if (act === "done" || act === "cancel" || act === "postpone" || act === "buyDone" || act === "buyCancel") {
    changes.slice().forEach(function(ch) {
      if (!ch || !ch.item) return;
      if (ch.kind === "All") {
        var ls = linkedListsForTask(ch.item.Идентификатор);
        ls.forEach(function(l) {
          var lp = {};
          if (act === "done" || act === "cancel") lp["Статус"] = act === "done" ? "Завершен" : "Отменен";
          else if (act === "postpone") lp["Дата"] = ch.item.ДатаВыполнения;
          if (Object.keys(lp).length) { var lch = applySwipeProps("Buy", l, false, lp); if (lch) changes.push(lch); }
        });
      } else if (ch.kind === "Buy" && (act === "buyDone" || act === "buyCancel")) {
        var ts = linkedTasksForList(ch.item);
        ts.forEach(function(t) {
          var tch = applySwipeProps("All", t, false, { "СтатусДела": act === "buyDone" ? "Выполнено" : "Отменено" });
          if (tch) changes.push(tch);
        });
      }
    });
  }
  if (!changes.length) return;
  if (selectedSet.size > 0) clearSelection();
  var actNames = {
    postpone: "Отложено", done: "Выполнено", cancel: "Отменено",
    delNote: "Удалено", toTask: "Перенесено в дела",
    approveVac: "Утверждено", cancelVac: "Отменено",
    buyDone: "Выполнено", buyCancel: "Отменено"
  };
  var isRemoval = act === "done" || act === "cancel" || act === "delNote" || act === "buyDone" || act === "buyCancel";
  var resCls = (act === "done" || act === "approveVac" || act === "buyDone") ? "ok" : (act === "postpone" ? "warn" : "err");
  var msg = (actNames[act] || "Выполнено") + (targets.length > 1 ? " (" + targets.length + ")" : "");
  var resTab = srcTab || ((act === "buyDone" || act === "buyCancel") ? "Buy" : (currentTab === "Today" ? "All" : currentTab));
  showSwipeResultThen(targets, msg, resCls, isRemoval, resTab, { changes: changes, scope: srcScope });
  if (act === "done" && typeof completeDailyTask === "function") {
    targets.forEach(function(i) { var task = appData.All && appData.All[i]; if (task && task.Идентификатор) completeDailyTask(task.Идентификатор); });
  }
}
var suppressFocusUntil = 0;
document.addEventListener("focusin", function(e) {
  if (Date.now() < suppressFocusUntil && e.target && e.target.closest && e.target.closest("#mSheet")) {
    if (e.target.blur) e.target.blur();
  }
}, true);
function syncListModalScroll() {
  var m = document.getElementById("mSheet");
  var body = m && m.classList.contains("list-modal") ? m.querySelector(".modal-body") : null;
  if (!body) return;
  var prevScroll = body.scrollTop;
  body.style.height = "";
  body.classList.remove("no-scroll");
  m.classList.remove("list-fits");
  var natural = body.scrollHeight, avail = body.clientHeight;
  var fits = natural <= avail + 1;
  m.classList.toggle("list-fits", fits);
  body.classList.toggle("no-scroll", fits);
  if (fits) { body.style.height = natural + "px"; body.scrollTop = 0; }
  else if (prevScroll > 0) body.scrollTop = Math.min(prevScroll, Math.max(0, natural - avail));
}
function lockBodyScroll() {
  if (document.body.classList.contains("modal-open")) return;
  var sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
  document.body.classList.add("modal-open");
  if (sbw > 0) {
    document.documentElement.style.setProperty("--sbw", sbw + "px");
    document.body.style.paddingRight = sbw + "px";
  }
}
function unlockBodyScroll() {
  document.body.classList.remove("modal-open");
  document.documentElement.style.removeProperty("--sbw");
  document.body.style.paddingRight = "";
}
function openModalSheet() {
  var ov = document.getElementById("mOv"), mOpen = document.getElementById("mSheet");
  if (ov) ov.style.removeProperty("--modal-blur");
  if (mOpen) { mOpen.style.transform = ""; mOpen.style.transformOrigin = ""; mOpen.classList.remove("modal-dragging"); }
  suppressFocusUntil = Date.now() + 450;
  lockBodyScroll();
  resetKeyboardLayoutForModal();
  ov.classList.remove("show");
  void ov.offsetWidth;
  ov.classList.add("show");
  syncListModalScroll();
  requestAnimationFrame(function() { syncListModalScroll(); requestAnimationFrame(syncListModalScroll); });
  setTimeout(function() {
    if (Date.now() < suppressFocusUntil) {
      var ae = document.activeElement, m = document.getElementById("mSheet");
      if (ae && m && m.contains(ae) && ae.blur) ae.blur();
    }
  }, 70);
}
function closeModal(force) {
  if (force || !cardDirty) {
    var ov = document.getElementById("mOv"), m = document.getElementById("mSheet");
    var ae = document.activeElement;
    if (ae && ae.blur && ((m && m.contains(ae)) || document.body.classList.contains("form-open"))) {
      try { ae.blur(); } catch (e) {}
    }
    ov.classList.remove("show");
    setTimeout(function() {
      if (m && !ov.classList.contains("show")) {
        m.classList.remove("form-modal", "list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "exp-chart-modal", "vac-stats-modal", "buy-modal", "buy-item-modal", "modal-dragging", "rem-modal", "stats-filters-hidden", "hero-info-modal", "exp-cal-modal");
        m.querySelectorAll(".adv-panel.open").forEach(function(p) { p.classList.remove("open"); });
        m.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); if (typeof cselResetSearch === "function") cselResetSearch(el); });
        if (typeof resetReminderCtx === "function") resetReminderCtx();
        if (m.style) { m.style.transform = ""; m.style.transformOrigin = ""; m.style.opacity = ""; m.style.transition = ""; }
        var ovEl = document.getElementById("mOv"); if (ovEl) { ovEl.style.opacity = ""; ovEl.style.transition = ""; ovEl.style.removeProperty("--modal-blur"); }
        unlockBodyScroll();
        document.body.classList.remove("form-open", "quick-input-active");
        if (appSettings.pushEnabled && typeof schedulePushSync === "function") { try { schedulePushSync(); } catch (eSP) {} }
        resetKeyboardLayoutForModal();
        if (modalCtx.sh === "Expenses") { clearExpRowPending(false); expCtx.mode = null; expDraft = null; expRowSel.clear(); }
        if (modalCtx.sh === "Buy") { clearBuyPendingTimers(); buyCtx.mode = null; buyCtx.draft = null; buyCtx.itemDraft = null; buyRowSel.clear(); }
        if (pendingRenderDeferred) {
          pendingRenderDeferred = false;
          if (Date.now() > (window.__mdLastSaveTransitionAt || 0) + 700) saveUiTransition();
        }
      }
    }, 140);
  }
}
document.addEventListener("touchmove", function(e) {
  if (!document.body.classList.contains("modal-open")) return;
  var t = e.target;
  if (t && t.closest && t.closest("#mSheet .modal-body.no-scroll")) {
    if (t.closest(".csel-list")) return;
    if (e.cancelable) e.preventDefault(); return;
  }
  if (t && t.closest && t.closest(".csel-list")) return;
  if (!(t && t.closest && (t.closest("#mSheet") || t.closest("#shareSheet")))) { if (e.cancelable) e.preventDefault(); }
}, { passive: false });
function openReschedModal(targets, tab, scope) {
  tab = tab || "All";
  window.__mdReschedScope = scope || "";
  var now = getTZNow(), today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), btns = "", tStr = esc(JSON.stringify(targets));
  var firstItem = appData[tab] && appData[tab][targets && targets[0]];
  var firstDate = firstItem ? parseRuDate(tab === "All" ? firstItem.ДатаВыполнения : firstItem.Дата) : null;
  var defTime = firstDate ? (pad2(firstDate.getHours()) + ":" + pad2(firstDate.getMinutes())) : "09:00";
  var defDate = firstDate ? toInD(firstDate) : toInD(today0);
  for (var off = 0; off <= 7; off++) {
    if (off === 6) continue;
    var dt = new Date(today0.getTime() + off * 86400000);
    var lbl = off === 0 ? "Сегодня" : off === 1 ? "Завтра" : off === 7 ? "Через неделю" : DAYS_RU[dt.getDay()];
    btns += '<button type="button" class="btn btn-sec" style="justify-content:flex-start" onclick="applyResched(' + tStr + ',\'' + toInD(dt) + '\',\'' + tab + '\')">' + lbl + " (" + pad2(dt.getDate()) + "." + pad2(dt.getMonth() + 1) + ')</button>';
  }
  var m = document.getElementById("mSheet"); m.classList.remove("form-modal", "list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "exp-chart-modal", "buy-modal", "buy-item-modal");
  document.body.classList.remove("form-open");
  m.innerHTML = '<div class="m-head"><h2>' + (tab === "Expenses" ? "Перенести расход" : tab === "Buy" ? "Перенести список" : "Перенести дело") + '</h2><button type="button" class="close-round" onclick="closeModal(true)">' + X_SVG + '</button></div>' +
    '<div style="display:flex;flex-direction:column;gap:7px">' + btns + '</div>' +
    '<div class="row2"><div class="fg"><label>Дата</label><input type="date" class="fc" id="rs_date" value="' + defDate + '" /></div><div class="fg"><label>Время</label><input type="time" class="fc" id="rs_time" value="' + defTime + '" /></div></div>' +
    '<div class="m-foot"><button class="btn btn-pri" onclick="applyResched(' + tStr + ',null,\'' + tab + '\')">Сохранить</button></div>';
  openModalSheet();
}
function applyResched(targets, directVal, tab) {
  tab = tab || "All";
  var val = directVal || (document.getElementById("rs_date") || {}).value; if (!val) return;
  var tm = (document.getElementById("rs_time") || {}).value || "00:00";
  var tparts = String(tm).split(":"); var th = Math.max(0, Math.min(23, parseInt(tparts[0], 10) || 0)), tmin = Math.max(0, Math.min(59, parseInt(tparts[1], 10) || 0));
  var p = val.split("-"), newStr = p[2] + "." + p[1] + "." + p[0] + " " + pad2(th) + ":" + pad2(tmin) + ":00";
  var changes = [], oldTab = currentTab;
  (targets || []).forEach(function(i) {
    var item = appData[tab] && appData[tab][i];
    if (!item) return;
    if (tab === "Expenses") {
      var rowDates = [];
      (item.Расходы || []).forEach(function(r) { rowDates.push({ r:r, fact:r.ДатаФактическаяОплаты, plan:r.ДатаПлановаяОплаты }); });
      var expChange = applySwipeProps(tab, item, false, { Дата:newStr });
      (item.Расходы || []).forEach(function(r) { r.ДатаФактическаяОплаты = newStr; r.ДатаПлановаяОплаты = newStr; });
      if (expChange) { expChange.rowDates = rowDates; changes.push(expChange); }
    } else if (tab === "Buy") {
      changes.push(applySwipeProps(tab, item, false, { Дата:newStr }));
    } else {
      var oldExR = item.ДатаВыполнения, oldEndR = item.ДатаОкончания;
      var prR = { ДатаВыполнения:newStr };
      if (oldEndR) prR["ДатаОкончания"] = shiftTaskEndAfterDateChange(oldExR, oldEndR, newStr);
      changes.push(applySwipeProps("All", item, false, prR));
    }
  });
  if (tab === "All" || tab === "Buy") {
    changes.slice().forEach(function(ch) {
      if (!ch || !ch.item) return;
      if (tab === "All") {
        linkedListsForTask(ch.item.Идентификатор).forEach(function(l) {
          var lch = applySwipeProps("Buy", l, false, { "Дата": ch.item.ДатаВыполнения }); if (lch) changes.push(lch);
        });
      } else {
        linkedTasksForList(ch.item).forEach(function(t) {
          var tch = applySwipeProps("All", t, false, { "ДатаВыполнения": ch.item.Дата }); if (tch) changes.push(tch);
        });
      }
    });
  }
  if (!changes.length) return;
  var rScope = window.__mdReschedScope || ""; window.__mdReschedScope = "";
  clearSelection(); closeModal(true);
  showSwipeResultThen(targets, "Перенесено" + (changes.length > 1 ? " (" + changes.length + ")" : ""), "warn", false,
    (oldTab === "Today" && tab === "All") ? "All" : tab, { changes:changes, scope: rScope });
}
function getNodeByPath(root, path) { var cur = root; for (var i = 0; i < path.length; i++) cur = cur.children[path[i]]; return cur; }
var UP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>';
var DOWN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
function xBtn(js) { return '<button type="button" class="x-btn" onclick="' + js + '" title="Удалить" aria-label="Удалить">' + X_SVG + '</button>'; }
function moveBtns(jsUp, jsDown, canUp, canDown) {
  return '<button type="button" class="move-btn" ' + (canUp ? 'onclick="' + jsUp + '"' : 'disabled') + ' title="Выше" aria-label="Выше">' + UP_SVG + '</button><button type="button" class="move-btn" ' + (canDown ? 'onclick="' + jsDown + '"' : 'disabled') + ' title="Ниже" aria-label="Ниже">' + DOWN_SVG + '</button>';
}
var filterSortTab = "filter";
function moveFilterNode(path, dir) {
  var parent = getNodeByPath(filterTree[currentTab], path.slice(0, -1)); if (!parent || !parent.children) return;
  var i = path[path.length - 1], j = i + dir;
  if (j < 0 || j >= parent.children.length) return;
  var t = parent.children[i]; parent.children[i] = parent.children[j]; parent.children[j] = t;
  openFilterSortModal("filter");
}
function moveSortRule(idx, dir) {
  var sr = sortRules[currentTab], j = idx + dir;
  if (j < 0 || j >= sr.length) return;
  var t = sr[idx]; sr[idx] = sr[j]; sr[j] = t;
  openFilterSortModal("sort");
}
function setFilterRuleField(path, value) {
  var node = getNodeByPath(filterTree[currentTab], path); if (!node) return;
  node.field = value; node.val = "";
  openFilterSortModal("filter");
}
function setFilterRuleVal(path, value) {
  var node = getNodeByPath(filterTree[currentTab], path); if (!node) return;
  node.val = value === undefined || value === null ? "" : String(value);
}
function filterFieldOptions(tab, field) {
  if (field === "СтатусДела") return ENUMS.СтатусыДела.slice();
  if (field === "Приоритет") return ENUMS.ПриоритетыДела.slice();
  if (field === "Статус") {
    if (tab === "Vacations") return ENUMS.СтатусыОтпуска.slice();
    if (tab === "Buy") return ENUMS.СтатусыПокупок.slice();
  }
  if (field === "Категория") return getDicts().categories.slice();
  if (field === "Исполнитель" || field === "Сотрудник") return getDicts().employees.slice();
  if (field === "ВидРасхода") return getExpenseTypeList("").slice();
  return null;
}
function filterValueControl(node, pStr) {
  var field = node.field || "";
  var opts = filterFieldOptions(currentTab, field);
  if (opts) {
    var items = [{ v: "", l: "— выберите —" }].concat(opts.map(function(x) { return { v: x, l: x }; }));
    return buildSelect("", items, node.val || "", "setFilterRuleVal(" + pStr + ",value)");
  }
  if (["ДатаВыполнения", "Дата", "Период", "ДатаНачала", "ДатаОкончания"].indexOf(field) !== -1) {
    var d = parseRuDate(node.val), inVal = d ? toInD(d) : "";
    return '<input type="date" class="fc" value="' + esc(inVal) + '" onchange="setFilterRuleVal(' + pStr + ',this.value ? fromInD(this.value) : \'\')" />';
  }
  if (["Сумма", "СуммаРасхода", "КоличествоДней"].indexOf(field) !== -1) {
    return '<input type="text" inputmode="decimal" class="fc" placeholder="Значение..." value="' + esc(node.val || "") + '" oninput=\'setFilterRuleVal(' + pStr + ',this.value)\' />';
  }
  return '<input type="text" class="fc" placeholder="Значение..." value="' + esc(node.val || "") + '" oninput=\'setFilterRuleVal(' + pStr + ',this.value)\' />';
}
function renderFilterNode(node, path, flds, opItems) {
  var pStr = JSON.stringify(path);
  var parent = path.length ? getNodeByPath(filterTree[currentTab], path.slice(0, -1)) : null;
  var i = path.length ? path[path.length - 1] : -1;
  var total = parent && parent.children ? parent.children.length : 0;
  var mv = path.length ? moveBtns("moveFilterNode(" + pStr + ",-1)", "moveFilterNode(" + pStr + ",1)", i > 0, i < total - 1) : "";
  var delJs = "getNodeByPath(filterTree[currentTab]," + JSON.stringify(path.slice(0, -1)) + ").children.splice(" + i + ",1);openFilterSortModal('filter')";
  if (node.type === "group") {
    var gSel = buildSelect("", [{ v: "AND", l: "Группа «И» (все)" }, { v: "OR", l: "Группа «ИЛИ» (любое)" }], node.op, "getNodeByPath(filterTree[currentTab]," + pStr + ").op=value");
    var delB = path.length === 0 ? "" : xBtn(delJs);
    var chHtml = (node.children || []).map(function(c, idx) { return renderFilterNode(c, path.concat(idx), flds, opItems); }).join("");
    return '<div class="f-tree-grp"><div class="rule-top">' + gSel + mv + delB + '</div>' + chHtml + '<div class="row2"><button type="button" class="btn btn-sec btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + pStr + ').children.push({type:\'rule\',field:FIELDS_MAP[currentTab][0],op:\'eq\',val:\'\'});openFilterSortModal(\'filter\')">+ Условие</button><button type="button" class="btn btn-sec btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + pStr + ').children.push({type:\'group\',op:\'AND\',children:[]});openFilterSortModal(\'filter\')">+ Группа</button></div></div>';
  }
  return '<div class="rule-box"><div class="rule-top">' + buildSelect("", flds, node.field, "setFilterRuleField(" + pStr + ",value)") + mv + xBtn(delJs) + '</div><div class="row2">' + buildSelect("", opItems, node.op, "getNodeByPath(filterTree[currentTab]," + pStr + ").op=value") + filterValueControl(node, pStr) + '</div></div>';
}
function renderSortBody() {
  var sr = sortRules[currentTab], flds = fieldItemsFor(currentTab), dirItems = [{ v: "asc", l: "По возр. ↑" }, { v: "desc", l: "По убыв. ↓" }];
  var rows = sr.map(function(r, idx) {
    return '<div class="sort-item"><div class="sort-row"><span class="badge">' + (idx + 1) + '</span>' + buildSelect("", flds, r.field, "sortRules[currentTab][" + idx + "].field=value") + xBtn("sortRules[currentTab].splice(" + idx + ",1);openFilterSortModal('sort')") + '</div><div class="sort-row">' + buildSelect("", dirItems, r.dir, "sortRules[currentTab][" + idx + "].dir=value") + moveBtns("moveSortRule(" + idx + ",-1)", "moveSortRule(" + idx + ",1)", idx > 0, idx < sr.length - 1) + '</div></div>';
  }).join("");
  return (rows || '<div style="text-align:center;color:var(--muted);padding:12px;font-size:14px">Сортировка не задана</div>') + '<button type="button" class="btn btn-sec btn-sm" onclick="sortRules[currentTab].push({field:FIELDS_MAP[currentTab][0],dir:\'asc\'});openFilterSortModal(\'sort\')">+ Добавить колонку</button>';
}
function openFilterSortModal(tab) {
  if (tab) filterSortTab = tab;
  var flds = fieldItemsFor(currentTab), opItems = OPS.map(function(o) { return { v: o.id, l: o.name }; });
  var active = filterSortTab === "sort" ? "sort" : "filter";
  var bodyHtml = active === "sort" ? renderSortBody() : renderFilterNode(filterTree[currentTab], [], flds, opItems);
  var resetJs = active === "sort" ? "sortRules=JSON.parse(JSON.stringify(DEFAULT_SORTS));openFilterSortModal('sort')" : "filterTree=JSON.parse(JSON.stringify(DEFAULT_FILTERS));openFilterSortModal('filter')";
  var m = document.getElementById("mSheet");
  document.body.classList.remove("form-open");
  m.classList.remove("form-modal"); m.classList.add("list-modal");
  m.innerHTML = '<div class="m-head"><h2>Отбор и сортировка</h2><button type="button" class="close-round" onclick="closeModal(true)">' + X_SVG + '</button></div>' +
    '<div class="fs-tabs"><button type="button" class="fs-tab ' + (active === "filter" ? "active" : "") + '" onclick="openFilterSortModal(\'filter\')">Отбор</button><button type="button" class="fs-tab ' + (active === "sort" ? "active" : "") + '" onclick="openFilterSortModal(\'sort\')">Сортировка</button></div>' +
    '<div class="modal-body">' + bodyHtml + '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-del" onclick="' + resetJs + '">Сбросить</button><button type="button" class="btn btn-pri" onclick="saveCfg();closeModal(true);animateListChange(function(){renderCurrentTab();})">Применить</button></div>';
  openModalSheet();
}
function openFilterModal() { openFilterSortModal("filter"); }
function openSortModal() { openFilterSortModal("sort"); }
function updateTaskStatusNote(forceText) {
  var el = document.getElementById("elStatusNote"); if (!el) return;
  var text = forceText || (syncBusy ? "Синхронизация…" : (onlineMode
    ? "Онлайн — данные из Google Таблицы."
    : (navigator.onLine ? "Данные из кэша." : "Нет сети — данные из кэша.")));
  var last = sheetLastTs();
  if (last) {
    var ld = new Date(last);
    text += " Обновлено " + pad2(ld.getDate()) + "." + pad2(ld.getMonth() + 1) + " " + pad2(ld.getHours()) + ":" + pad2(ld.getMinutes()) + ".";
  }
  var q = readGsQueue().length;
  if (q) text += " В очереди: " + q + ".";
  el.textContent = text;
}
function toggleSyncFlag(kind) {
  var key = kind === "Expenses" ? "syncExpenses" : (kind === "Buy" ? "syncBuy" : "syncAll");
  appSettings[key] = !(appSettings[key] !== false);
  saveCfg();
  if (currentTab === "Settings") renderCurrentTab();
  if (typeof refreshConnBadge === "function") { try { refreshConnBadge(true); } catch (e) {} }
  if (typeof updateTaskStatusNote === "function") { try { updateTaskStatusNote(); } catch (e) {} }
  showToast(appSettings[key] ? "Обмен включён" : "Обмен выключен");
}
function fmtIsoDateRu(s) {
  var p = String(s || "").split("-");
  return p.length === 3 ? p[2] + "." + p[1] + "." + p[0] : String(s || "");
}
function transportRateSettingsHtml() {
  function block(key, title, amtId, fromId) {
    var list = getTransportRates(key);
    var last = list.length ? list[list.length - 1] : { from: toInD(getTZNow()), amount: transportRateDefault(key) };
    var hist = "";
    if (list.length > 1) {
      hist = '<div class="tr-history">' + list.map(function(x) {
        return '<span class="tr-hist-item"><b>' + esc(fmtAmountPlain(x.amount)) + ' ₽</b> с ' + esc(fmtIsoDateRu(x.from)) +
          '<button type="button" class="tr-hist-del" title="Удалить тариф" aria-label="Удалить тариф" onclick="deleteTransportRateFromSettings(\'' + key + '\',\'' + esc(x.from) + '\')">×</button></span>';
      }).join("") + '</div>';
    }
    return '<div class="tr-rate-block"><div class="tr-rate-title">' + title + '</div>' +
      '<div class="tr-rate-fields">' +
        '<div class="fg"><label>Сумма, ₽</label><input type="text" inputmode="decimal" class="fc" id="' + amtId + '" value="' + esc(fmtAmountPlain(last.amount)) + '" onkeydown="if(event.key===\'Enter\'){event.preventDefault();saveTransportRatesFromSettings();}" /></div>' +
        '<div class="fg"><label>Действует с</label><input type="date" class="fc" id="' + fromId + '" value="' + esc(last.from) + '" /></div>' +
      '</div>' + hist + '</div>';
  }
  return block("metroBus", "Метро и автобус", "tr_metro_amt", "tr_metro_from") +
    block("mcd", "МЦД", "tr_mcd_amt", "tr_mcd_from");
}
function saveTransportRatesFromSettings() {
  var defs = [
    { key: "metroBus", amt: "tr_metro_amt", from: "tr_metro_from", label: "Метро и автобус" },
    { key: "mcd", amt: "tr_mcd_amt", from: "tr_mcd_from", label: "МЦД" }
  ];
  var items = [], err = "";
  defs.forEach(function(x) {
    if (err) return;
    var a = document.getElementById(x.amt), f = document.getElementById(x.from);
    var amount = expNum(a ? a.value : ""), from = String(f ? f.value : "").trim();
    if (!(amount > 0)) { err = "Укажите сумму: " + x.label; return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) { err = "Укажите дату: " + x.label; return; }
    items.push({ key: x.key, amount: amount, from: from });
  });
  if (err) { showToast(err); return; }
  items.forEach(function(x) { saveTransportRate(x.key, x.amount, x.from); });
  showToast("Тарифы транспорта сохранены");
  renderCurrentTab();
}
function deleteTransportRateFromSettings(key, from) {
  deleteTransportRate(key, from);
  showToast("Тариф удалён");
  if (currentTab === "Settings") renderCurrentTab();
}
function renderSettings(area) {
  var upd = localStorage.getItem("md_upd") || "не сохранялось";
  var hourOpts = []; for (var hh = 0; hh <= 23; hh++) hourOpts.push({ v: String(hh), l: pad2(hh) + ":00" });
  var toHourOpts = []; for (var hh2 = 1; hh2 <= 24; hh2++) toHourOpts.push({ v: String(hh2), l: pad2(hh2) + ":00" });
  var d = getDicts();
  var faceBtn = hasFace()
    ? '<button type="button" class="btn btn-del" onclick="disableFaceID()">Отключить Face ID</button>'
    : '<button type="button" class="btn btn-pri" onclick="setupFaceID()">Включить Face ID на iPhone</button>';
  var lastTs = (typeof sheetLastTs === "function") ? sheetLastTs() : 0;
  if (!lastTs) { var ud = parseRuDate(upd); if (ud) lastTs = ud.getTime(); }
  var lastUpdTxt = lastTs ? (function() { var d = new Date(lastTs); return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()); })() : "не обновлялось";
  var conflictCount = (typeof readSheetConflicts === "function") ? readSheetConflicts().length : 0;
  area.innerHTML = '<div class="grid">' +
    '<div class="card settings-card sync-card"><div class="sync-card-head"><h3>Google Таблица</h3></div>' +
    '<div class="settings-note">PWA синхронизируется с Google Таблицей, а не с локальным XLSX-файлом.</div>' +
    '<div class="gs-sync-row"><div class="fg"><div class="tbl-tag sync-toggle ' + (appSettings.syncAll !== false ? 'sync-on' : 'sync-off') + '" role="button" tabindex="0" onclick="toggleSyncFlag(\'All\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();toggleSyncFlag(\'All\')}" title="Включить/выключить обмен">Дела · Блокнот · Отпуска</div><input type="text" class="fc" value="' + esc(appSettings.gsheetUrl || "") + '" oninput="appSettings.gsheetUrl=this.value.trim();saveCfg()" /></div></div>' +
    '<div class="gs-sync-row"><div class="fg"><div class="tbl-tag sync-toggle ' + (appSettings.syncExpenses !== false ? 'sync-on' : 'sync-off') + '" role="button" tabindex="0" onclick="toggleSyncFlag(\'Expenses\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();toggleSyncFlag(\'Expenses\')}" title="Включить/выключить обмен">Расходы</div><input type="text" class="fc" value="' + esc(appSettings.gsheetExpensesUrl || "") + '" oninput="appSettings.gsheetExpensesUrl=this.value.trim();saveCfg()" /></div></div>' +
    '<div class="gs-sync-row"><div class="fg"><div class="tbl-tag sync-toggle ' + (appSettings.syncBuy !== false ? 'sync-on' : 'sync-off') + '" role="button" tabindex="0" onclick="toggleSyncFlag(\'Buy\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();toggleSyncFlag(\'Buy\')}" title="Включить/выключить обмен">Списки</div><input type="text" class="fc" value="' + esc(appSettings.gsheetBuyUrl || "") + '" oninput="appSettings.gsheetBuyUrl=this.value.trim();saveCfg()" /></div></div></div>' +
    '<div class="card settings-card"><h3>Push-уведомления</h3>' +
    '<div class="settings-note">Для уведомлений на заблокированном телефоне. Укажите URL развёрнутого push-воркера и включите подписку.</div>' +
    '<div class="fg"><label>URL push-сервера</label><input type="text" class="fc" id="s_push_url" value="' + esc(appSettings.pushUrl || "") + '" placeholder="https://ваш-воркер.workers.dev" oninput="appSettings.pushUrl=this.value.trim();saveCfg()" /></div>' +
    '<div class="push-actions"><button type="button" class="btn btn-pri" onclick="enablePushNotifications()">' + (appSettings.pushEnabled ? "Обновить подписку" : "Включить уведомления") + '</button></div></div>' +
    '<div class="card settings-card"><h3>Безопасность</h3>' +
    faceBtn +
    '<div class="fg"><label>Код-пароль из 4 цифр</label><div class="pin-set-row"><input type="password" inputmode="numeric" maxlength="4" class="fc" id="s_pin" placeholder="••••" autocomplete="new-password" /><button type="button" class="btn btn-pri" onclick="savePinFromSettings()">Сохранить</button></div></div></div>' +
    '<div class="card settings-card"><h3>Оформление и регион</h3>' +
        '<div class="thm-sw"><button type="button" class="thm-opt ' + (themeMode === "auto" ? "active" : "") + '" onclick="setThemeMode(\'auto\')">Авто</button><button type="button" class="thm-opt ' + (themeMode === "light" ? "active" : "") + '" onclick="setThemeMode(\'light\')">☀️ Светлая</button><button type="button" class="thm-opt ' + (themeMode === "dark" ? "active" : "") + '" onclick="setThemeMode(\'dark\')">🌙 Тёмная</button></div>' +
    '<div class="fg"><label>Исполнитель</label>' + buildSelect("s_emp", appendNewOpt(d.employees, "Новый исполнитель"), appSettings.defEmp, "onSettingsEmpSelect(value)", "", "employees") + '</div>' +
    '<div class="row2"><div class="fg"><label>Светлая тема с</label>' + buildSelect("s_theme_light", hourOpts, String(appSettings.themeLightFrom), "setThemeLightFrom(value)") + '</div><div class="fg"><label>Тёмная тема с</label>' + buildSelect("s_theme_dark", hourOpts, String(appSettings.themeDarkFrom), "setThemeDarkFrom(value)") + '</div></div>' +
    '<div class="settings-note">Работает в режиме «Авто»: светлая тема действует от времени начала до времени начала тёмной.</div>' +
    '<div class="row2"><div class="fg"><label>Расписание с</label>' + buildSelect("s_sched_from", hourOpts, String(appSettings.schedFrom), "setSchedFrom(value)") + '</div><div class="fg"><label>Расписание до</label>' + buildSelect("s_sched_to", toHourOpts, String(appSettings.schedTo), "setSchedTo(value)") + '</div></div>' +
    '<div class="settings-note">Показываемый период расписания. По умолчанию 7:00–23:00.</div></div>' +
    '<div class="card settings-card"><h3>Транспорт</h3>' +
    '<div class="settings-note">Суммы для вида расхода «Транспорт» подставляются по дате расхода. Если дата расхода раньше указанной, используется предыдущий тариф (по умолчанию: с 02.01.2026 — 75 и 102 ₽, с 02.01.2027 — 84 и 116 ₽).</div>' +
    transportRateSettingsHtml() +
    '<div class="push-actions"><button type="button" class="btn btn-pri" onclick="saveTransportRatesFromSettings()">Сохранить тарифы</button></div></div>' +
    '<div class="card settings-card"><h3>Синхронизация и данные</h3><div class="settings-note">Обновлено: ' + esc(lastUpdTxt) + ' · версия ' + esc(APP_VER) + '</div>' +
    '<div class="settings-links"><button type="button" class="btn btn-sec btn-sm" onclick="openSyncHistoryModal()">История синхронизации</button>' +
    (conflictCount ? '<button type="button" class="btn btn-del btn-sm" onclick="openConflictResolver()">Конфликты · ' + conflictCount + '</button>' : '') +
    '<button type="button" class="btn btn-del btn-sm settings-clear-right" onclick="clearAll()">Очистить кэш</button></div></div></div>';
  updateTaskStatusNote();
}
function clearTaskEnd() {
  var el = document.getElementById("f_end"); if (el) el.value = "";
  cardDirty = true; refreshFormSummary();
}
function taskParseAddDays(base, n) {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
}
function parseTaskTextIntoForm(text) {
  var hintEl = document.getElementById("taskParseHint");
  var fd = document.getElementById("f_d");
  if (!fd) return;
  var src = String(text || "");
  var low = src.toLowerCase().replace(/ё/g, "е");
  var now = getTZNow();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var dateFound = null, dateLabel = "";
  var m;
  if ((m = /(^|\s)послезавтра(?=$|[\s,.!?;:])/.exec(low))) { dateFound = taskParseAddDays(today, 2); dateLabel = "послезавтра"; }
  else if ((m = /(^|\s)завтра(?=$|[\s,.!?;:])/.exec(low))) { dateFound = taskParseAddDays(today, 1); dateLabel = "завтра"; }
  else if ((m = /(^|\s)сегодня(?=$|[\s,.!?;:])/.exec(low))) { dateFound = today; dateLabel = "сегодня"; }
  else if ((m = /(^|\s)через\s+неделю(?=$|[\s,.!?;:])/.exec(low))) { dateFound = taskParseAddDays(today, 7); dateLabel = "через неделю"; }
  else if ((m = /(^|\s)через\s+(\d{1,2})\s+(?:день|дня|дней)(?=$|[\s,.!?;:])/.exec(low))) { dateFound = taskParseAddDays(today, Math.min(365, Number(m[2]) || 1)); dateLabel = "через " + m[2] + " дн."; }
  var wdMap = { "понедельник": 1, "вторник": 2, "среда": 3, "среду": 3, "четверг": 4, "пятница": 5, "пятницу": 5, "суббота": 6, "субботу": 6, "воскресенье": 0, "воскресение": 0 };
  if (!dateFound && (m = /(^|\s)(?:в|во|на)\s+(понедельник|вторник|среду|среда|четверг|пятницу|пятница|субботу|суббота|воскресенье|воскресение)(?=$|[\s,.!?;:])/.exec(low))) {
    var wd = wdMap[m[2]];
    if (wd !== undefined) {
      var diff = (wd - today.getDay() + 7) % 7;
      dateFound = taskParseAddDays(today, diff);
      dateLabel = m[2];
    }
  }
  if (!dateFound && (m = /(^|\s)(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=$|[\s,.!?;:])/.exec(low))) {
    var dd = Number(m[2]), mm = Number(m[3]), yy = m[4] ? Number(m[4]) : today.getFullYear();
    if (yy < 100) yy += 2000;
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) {
      var cand = new Date(yy, mm - 1, dd);
      if (cand.getDate() === dd && cand.getMonth() === mm - 1) {
        if (!m[4] && cand.getTime() < today.getTime()) cand = new Date(yy + 1, mm - 1, dd);
        dateFound = cand;
        dateLabel = pad2(dd) + "." + pad2(mm) + (m[4] ? "." + yy : "");
      }
    }
  }
  var timeFound = null, timeLabel = "";
  if ((m = /(^|\s)(?:в|к)\s+(\d{1,2}):(\d{2})(?=$|[\s,.!?;:])/.exec(low)) || (m = /(^|\s)(\d{1,2}):(\d{2})(?=$|[\s,.!?;:])/.exec(low))) {
    var hh = Number(m[2]), mi = Number(m[3]);
    if (hh >= 0 && hh <= 23 && mi >= 0 && mi <= 59) { timeFound = [hh, mi]; timeLabel = pad2(hh) + ":" + pad2(mi); }
  } else if ((m = /(^|\s)(?:в|к)\s+(\d{1,2})\s*(?:час|часа|часов|ч\.?)(?=$|[\s,.!?;:])/.exec(low)) || (m = /(^|\s)(?:в|к)\s+(\d{1,2})(?=$|[\s,.!?;:])/.exec(low))) {
    var hh2 = Number(m[2]);
    if (hh2 >= 0 && hh2 <= 23) { timeFound = [hh2, 0]; timeLabel = pad2(hh2) + ":00"; }
  }
  if (!dateFound && !timeFound) {
    if (hintEl) { hintEl.textContent = ""; hintEl.classList.remove("show"); }
    return;
  }
  var cur = parseRuDate(fromInDT(fd.value)) || parseRuDate(fmtRuDT(now));
  var res = new Date(cur.getTime());
  if (dateFound) { res.setFullYear(dateFound.getFullYear(), dateFound.getMonth(), dateFound.getDate()); }
  if (timeFound) { res.setHours(timeFound[0], timeFound[1], 0, 0); }
  else if (dateFound && !timeFound) {
    var oldCur = parseRuDate(fromInDT(fd.value));
    if (!oldCur) res.setHours(now.getHours(), now.getMinutes(), 0, 0);
  }
  var newIn = toInDT(fmtRuDT(res));
  if (fd.value !== newIn) {
    fd.value = newIn;
    cardDirty = true;
    refreshFormSummary();
  }
  if (hintEl) {
    var parts = [];
    if (dateLabel) parts.push("📅 " + dateLabel);
    if (timeLabel) parts.push("🕒 " + timeLabel);
    hintEl.textContent = "Распознано: " + parts.join(", ") + " — дата и время подставлены";
    hintEl.classList.add("show");
  }
}
function updateHashCategorySuggest(el) {
  var box = document.getElementById("hashSugg");
  if (!box || !el) return;
  var pos = (el.selectionStart !== null && el.selectionStart !== undefined) ? el.selectionStart : el.value.length;
  var before = String(el.value || "").slice(0, pos);
  var m = /(^|\s)#([^\s#]*)$/.exec(before);
  if (!m) { box.classList.remove("open"); box.innerHTML = ""; box._ctx = null; return; }
  var q = String(m[2] || "").toLowerCase();
  var cats = getDicts().categories.filter(function(c) { return !q || c.toLowerCase().indexOf(q) !== -1; });
  var exact = cats.some(function(c) { return c.toLowerCase() === q; });
  box._ctx = { start: pos - m[2].length - 1, end: pos, query: m[2] };
  var html = cats.slice(0, 8).map(function(c) {
    var safe = String(c).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    return '<button type="button" class="hash-sugg-item" onmousedown="event.preventDefault()" onclick="pickHashCategory(\'' + safe + '\')"><span class="hash-sugg-hash">#</span>' + esc(c) + '</button>';
  }).join("");
  if (q && !exact) {
    var safeQ = String(m[2]).trim().replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    html += '<button type="button" class="hash-sugg-item hash-sugg-new" onmousedown="event.preventDefault()" onclick="pickHashCategory(null)">+ Создать категорию «' + esc(m[2].trim()) + '»</button>';
  }
  if (!html) { box.classList.remove("open"); box.innerHTML = ""; return; }
  box.innerHTML = html;
  box.classList.add("open");
}
function onTaskTextInput(el) {
  autoGrow(el);
  parseTaskTextIntoForm(el.value);
  updateHashCategorySuggest(el);
}
function pickHashCategory(name) {
  var ta = document.getElementById("f_t"), box = document.getElementById("hashSugg");
  if (!ta || !box) return;
  var ctx = box._ctx;
  var chosen = name || (ctx ? String(ctx.query || "").trim() : "");
  if (ctx) {
    var val = String(ta.value || "");
    var before = val.slice(0, ctx.start), after = val.slice(ctx.end);
    ta.value = (before + after).replace(/[ \t]{2,}/g, " ").replace(/\s+([,.!?;:])/g, "$1").trim();
    try { ta.focus(); ta.setSelectionRange(ctx.start, ctx.start); } catch (e) {}
  }
  if (chosen) {
    var exists = getDicts().categories.some(function(c) { return c.toLowerCase() === chosen.toLowerCase(); });
    if (!exists) { try { addDictValue("categories", chosen); } catch (e2) {} }
    setSelectValue("f_c", chosen);
    cardDirty = true;
  }
  box.classList.remove("open"); box.innerHTML = ""; box._ctx = null;
  autoGrow(ta);
  refreshFormSummary();
}
document.addEventListener("pointerdown", function(e) {
  if (!e.target || !e.target.closest) return;
  if (e.target.closest(".hash-sugg")) return;
  var box = document.getElementById("hashSugg");
  if (box && box.classList.contains("open")) { box.classList.remove("open"); box.innerHTML = ""; box._ctx = null; }
}, true);
function refreshFormSummary() {
  var s = document.getElementById("formSummary"); if (!s) return;
  function val(id) { var el = document.getElementById(id); return el ? el.value : ""; }
  var parts = [];
  if (modalCtx.sh === "All") {
    var st = val("f_s"), pr = val("f_p"), cat = val("f_c"), emp = val("f_e"), dt = val("f_d"), endDt = val("f_end"), rep = val("f_rep");
    if (dt) {
      var dtTxt = fmtDateCompact(fromInDT(dt), true);
      if (endDt) {
        var edObj = parseRuDate(fromInDT(endDt));
        if (edObj) dtTxt += "–" + pad2(edObj.getHours()) + ":" + pad2(edObj.getMinutes());
      }
      parts.push(dtTxt);
    }
    if (rep) parts.push("🔁 " + rep);
    if (cat) parts.push(cat);
    if (Array.isArray(taskListDraft) && taskListDraft.length) {
      var lnames = taskListDraft.map(function(id) { var l = findBuyListById(id); return l ? listTitle(l) : ""; }).filter(function(x) { return !!x; });
      if (lnames.length) {
        var shown = lnames.length > 2 ? lnames.slice(0, 2).join(", ") + " +" + (lnames.length - 2) : lnames.join(", ");
        parts.push("📋 " + shown);
      }
    }
    if (emp) parts.push(emp); if (pr) parts.push(pr); if (st) parts.push(st);
    var remCb = document.getElementById("f_rem_on");
    if (remCb && remCb.checked) { var rv = val("f_d"); if (rv) parts.push("🔔 " + fmtDateCompact(fromInDT(rv), true)); }
  } else if (modalCtx.sh === "Notes") {
    var nd = val("f_nd"); if (nd) parts.push(fmtDateCompact(fromInDT(nd), true));
  } else if (modalCtx.sh === "Vacations") {
    var emp2 = val("f_e"), st2 = val("f_s"), dn = val("f_n"), d1 = val("f_d1"), d2 = val("f_d2");
    if (d1) parts.push(fmtDateCompact(fromInD(d1))); if (d2) parts.push(fmtDateCompact(fromInD(d2)));
    if (dn) parts.push(dn + " дн."); if (emp2) parts.push(emp2); if (st2) parts.push(st2);
  } else if (modalCtx.sh === "Expenses") {
    s.innerHTML = "";
    resizeExpDocContent();
    return;
  }
  s.innerHTML = parts.length ? parts.map(function(p, i) {
    return '<span class="sum-part">' + esc(p) + (i < parts.length - 1 ? '<span class="sum-sep">&nbsp;·&nbsp;</span>' : '') + '</span>';
  }).join('<wbr>') : "";
}
function positionAdvPanel() {
  var p = document.getElementById("advPanel"); if (!p || !p.classList.contains("open")) return;
  var parent = p.parentNode, ta = parent && parent.querySelector ? parent.querySelector(".ta-wrap") : null;
  if (ta && parent.getBoundingClientRect) {
    var pr = parent.getBoundingClientRect(), tr = ta.getBoundingClientRect();
    var sc = (parent.offsetWidth && pr.width) ? (pr.width / parent.offsetWidth) : 1;
    if (!sc || sc <= 0) sc = 1;
    p.style.top = ((tr.top - pr.top) / sc) + "px";
    p.style.height = (tr.height / sc) + "px";
  }
}
function toggleAdvPanel(force) {
  var p = document.getElementById("advPanel"); if (!p) return;
  var open = force === undefined ? !p.classList.contains("open") : !!force;
  p.classList.toggle("open", open);
  if (!open) p.querySelectorAll(".csel.open").forEach(function(el) { el.classList.remove("open", "drop-up"); });
  var btn = document.querySelector(".adv-toggle");
  if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) { positionAdvPanel(); resizeExpDocContent(); }
  refreshFormSummary();
}
function calcVacDays() { onVacEndChange(); }
function vacDateVal(v) {
  var s = String(v || "").split("-"); if (s.length !== 3) return null;
  var d = new Date(Number(s[0]), Number(s[1]) - 1, Number(s[2]));
  return isNaN(d.getTime()) ? null : d;
}
function vacDateValStr(d) { return d ? (d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate())) : ""; }
function vacDateNum(d) { return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
function onVacDaysInput() {
  var nEl = document.getElementById("f_n"), a = document.getElementById("f_d1"), b = document.getElementById("f_d2");
  if (nEl && a && b) {
    var n = Math.floor(Number(String(nEl.value || "").replace(",", ".")) || 0);
    if (n < 1) n = 1;
    if (String(nEl.value) !== "" && Number(nEl.value) < 1) nEl.value = n;
    var start = vacDateVal(a.value);
    if (start) { var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n - 1); b.value = vacDateValStr(end); }
  }
  cardDirty = true; refreshFormSummary();
}
function onVacStartChange() {
  var nEl = document.getElementById("f_n"), a = document.getElementById("f_d1"), b = document.getElementById("f_d2");
  if (a && b) {
    var start = vacDateVal(a.value);
    var n = nEl ? Math.max(1, Math.floor(Number(String(nEl.value || "").replace(",", ".")) || 1)) : 1;
    if (start) { var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n - 1); b.value = vacDateValStr(end); }
  }
  cardDirty = true; refreshFormSummary();
}
function onVacEndChange() {
  var nEl = document.getElementById("f_n"), a = document.getElementById("f_d1"), b = document.getElementById("f_d2");
  if (a && b) {
    var start = vacDateVal(a.value), end = vacDateVal(b.value);
    if (start && end) {
      if (vacDateNum(end) < vacDateNum(start)) { end = start; b.value = vacDateValStr(end); }
      var df = vacDateNum(end) - vacDateNum(start) + 1;
      if (nEl) nEl.value = df;
    }
  }
  cardDirty = true; refreshFormSummary();
}
function autoGrow(el) {
  if (!el) return;
  var cnt = document.getElementById("charCnt");
  if (cnt && (el.id === "f_t" || el.id === "f_c")) cnt.textContent = el.value.length + " / 1000";
  cardDirty = true;
}
function duplicateModalItem() {
  var sh = modalCtx.sh, idx = modalCtx.idx;
  if (!sh || idx < 0) return;
  var src = appData[sh][idx], now = fmtRuDT(getTZNow()), copy = Object.assign({}, src, { Идентификатор: genUUID() });
  if (sh === "All") {
    copy.Дата = now; copy.ТекстДела = document.getElementById("f_t").value.trim().slice(0, 1000);
    copy.СтатусДела = document.getElementById("f_s").value; copy.Приоритет = document.getElementById("f_p").value;
    copy.Категория = document.getElementById("f_c").value; copy.Исполнитель = document.getElementById("f_e").value;
    copy.ДатаВыполнения = fromInDT(document.getElementById("f_d").value);
    copy.ДатаОкончания = fromInDT((document.getElementById("f_end") || {}).value || "");
    copy.Повтор = (document.getElementById("f_rep") || {}).value || "";
  } else if (sh === "Notes") {
    var dtEl = document.getElementById("f_nd");
    copy.Период = dtEl && dtEl.value ? fromInDT(dtEl.value) : now;
    copy.ТекстЗаписи = document.getElementById("f_t").value.trim().slice(0, 1000);
  } else if (sh === "Vacations") {
    copy.Дата = now; copy.Сотрудник = document.getElementById("f_e").value;
    copy.Статус = document.getElementById("f_s").value; copy.КоличествоДней = Number(document.getElementById("f_n").value) || 0;
    copy.ДатаНачала = fromInD(document.getElementById("f_d1").value); copy.ДатаОкончания = fromInD(document.getElementById("f_d2").value);
    copy.Комментарий = document.getElementById("f_c").value.trim().slice(0, 1000);
  }
  if (modalCtx.isNew) appData[sh].splice(idx, 1);
  appData[sh].unshift(copy);
  openEdit(sh, 0, true);
  cardDirty = true;
  showToast("Создана копия (не сохранена)");
}
function openEdit(sh, idx, isNewFlag) {
  closeAllSwipes();
  modalCtx = { sh: sh, idx: idx, isNew: !!isNewFlag }; cardDirty = false;
  var saveLbl = isNewFlag ? "Создать" : "Сохранить";
  var it = appData[sh][idx], d = getDicts(), m = document.getElementById("mSheet");
  taskListDraft = sh === "All" ? getTaskListIds(it.Идентификатор || "") : [];
  var copyIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var advIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="16" x2="20" y2="16"/></svg>';
  var copyBtn = isNewFlag ? "" : '<button type="button" class="close-round copy-round" title="Копировать" onclick="duplicateModalItem()">' + copyIco + '</button>';
  var cardShareBtn = (!isNewFlag && SHARE_TABS[sh]) ? shareCardHtml() : "";
  var advBtn = '<button type="button" class="close-round adv-toggle" title="Дополнительно" aria-label="Дополнительно" aria-expanded="false" onclick="toggleAdvPanel()">' + advIco + '</button>';
  var headActs = '<div class="m-head-acts">' + cardShareBtn + copyBtn + advBtn + '<button type="button" class="close-round" title="Закрыть" onclick="attemptCloseModal()">' + X_SVG + '</button></div>';
  var advHead = '<div class="adv-head"><h3>Дополнительно</h3><button type="button" class="close-round" onclick="toggleAdvPanel(false)">' + X_SVG + '</button></div>';
  var summary = '<div class="adv-bar" onclick="toggleAdvPanel()" title="Дополнительно"><div class="form-summary" id="formSummary"></div></div>';
  var panelOpenTag = '<div class="adv-panel" id="advPanel">' + advHead + '<div class="adv-body">';
  var panelCloseTag = '</div></div>';
  var cardOpen = '<div class="form-card">' + summary;
  if (sh === "All") {
    var allHeadActs = '<div class="m-head-acts"><span id="taskSwitchSlot">' + (isNewFlag ? "" : taskSwitchBtnHtml(it.Идентификатор)) + '</span>' + cardShareBtn + copyBtn + advBtn + '<button type="button" class="close-round" title="Закрыть" onclick="attemptCloseModal()">' + X_SVG + '</button></div>';
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новое дело" : "Дело") + '</h2>' + allHeadActs + '</div>' +
      cardOpen +
      '<div class="link-line" id="taskLinkedLine">' + (isNewFlag ? "" : taskLinkedLineHtml(it.Идентификатор)) + '</div>' +
      '<div class="ta-wrap"><textarea class="fc" id="f_t" maxlength="1000" placeholder="Опишите дело... Например: завтра в 10:00 позвонить врачу #Работа" oninput="onTaskTextInput(this)">' + esc(it.ТекстДела || "") + '</textarea><span class="ta-count" id="charCnt">' + (it.ТекстДела || "").length + ' / 1000</span><div class="task-parse-hint" id="taskParseHint"></div><div class="hash-sugg" id="hashSugg"></div></div>' +
      panelOpenTag +
      '<div class="row2"><div class="fg"><label>Статус</label>' + buildSelect("f_s", ENUMS.СтатусыДела, it.СтатусДела || "Не начато", "cardDirty=true;refreshFormSummary()") + '</div><div class="fg"><label>Приоритет</label>' + buildSelect("f_p", ENUMS.ПриоритетыДела, it.Приоритет || "Средний", "cardDirty=true;refreshFormSummary()") + '</div></div>' +
      '<div class="fg"><label>Категория</label>' + buildSelect("f_c", appendNewOpt(d.categories, "Новая категория"), it.Категория || "Общее", "onTaskCategorySelect(value)", "", "categories") + '</div>' +
      '<div class="fg"><label>Исполнитель</label>' + taskEmpFieldHtml("f_e", it.Исполнитель, d) + '</div>' +
      '<div class="fg"><label>Дата и время</label><input type="datetime-local" class="fc" id="f_d" value="' + toInDT(it.ДатаВыполнения) + '" oninput="cardDirty=true;refreshFormSummary()" />' + taskQuickDateRowHtml("f_d") + '</div>' +
      '<div class="fg"><label>Окончание (необязательно)</label><div class="task-end-row"><input type="datetime-local" class="fc" id="f_end" value="' + toInDT(it.ДатаОкончания) + '" oninput="cardDirty=true;refreshFormSummary()" /><button type="button" class="qd-chip task-end-clear" onclick="clearTaskEnd()">Без окончания</button></div></div>' +
      '<div class="fg"><label>Повтор</label>' + buildSelect("f_rep", (typeof REPEAT_OPTIONS !== "undefined" ? REPEAT_OPTIONS : ["", "Ежедневно", "По будням", "Еженедельно", "Ежемесячно", "Ежегодно"]).map(function(v) { return { v: v, l: (typeof repeatLabel === "function" ? repeatLabel(v) : (v || "Не повторять")) }; }), it.Повтор || "", "cardDirty=true;refreshFormSummary()") + '</div>' +
      '<div class="fg"><label>Списки</label><div id="taskListsField">' + taskListsFieldHtml() + '</div></div>' +
      '<div class="fg"><label class="chk-row rem-chk"><input type="checkbox" id="f_rem_on" ' + (it.Напоминание ? 'checked' : '') + ' onchange="toggleRemField(this.checked);cardDirty=true;refreshFormSummary()" /> 🔔 Уведомление в дату и время выполнения</label></div></div>' +
      panelCloseTag + '</div>' +
      '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveTask(' + idx + ')">' + saveLbl + '</button></div>';
  } else if (sh === "Notes") {
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новая заметка" : "Заметка") + '</h2>' + headActs + '</div>' +
      cardOpen +
      '<div class="ta-wrap"><textarea class="fc" id="f_t" maxlength="1000" placeholder="Текст заметки..." oninput="autoGrow(this)">' + esc(it.ТекстЗаписи || "") + '</textarea><span class="ta-count" id="charCnt">' + (it.ТекстЗаписи || "").length + ' / 1000</span></div>' +
      panelOpenTag +
      '<div class="fg"><label>Дата и время</label><input type="datetime-local" class="fc" id="f_nd" value="' + toInDT(it.Период) + '" oninput="cardDirty=true;refreshFormSummary()" /></div>' +
      panelCloseTag + '</div>' +
      '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveNote(' + idx + ')">' + saveLbl + '</button></div>';
  } else if (sh === "Vacations") {
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новый отпуск" : "Отпуск") + '</h2>' + headActs + '</div>' +
      cardOpen +
      '<div class="ta-wrap"><textarea class="fc" id="f_c" maxlength="1000" placeholder="Комментарий..." oninput="autoGrow(this)">' + esc(it.Комментарий || "") + '</textarea><span class="ta-count" id="charCnt">' + (it.Комментарий || "").length + ' / 1000</span></div>' +
      panelOpenTag +
      '<div class="fg"><label>Сотрудник</label>' + buildSelect("f_e", appendNewOpt(d.employees, "Новый исполнитель"), it.Сотрудник, "onTaskEmpSelect(value)", "", "employees") + '</div>' +
      '<div class="row2"><div class="fg"><label>Статус</label>' + buildSelect("f_s", ENUMS.СтатусыОтпуска, it.Статус || "Черновик", "cardDirty=true;refreshFormSummary()") + '</div><div class="fg"><label>Дней</label><input type="number" inputmode="numeric" min="1" class="fc" id="f_n" value="' + (it.КоличествоДней || 1) + '" oninput="onVacDaysInput()" onchange="onVacDaysInput()" /></div></div>' +
      '<div class="row2"><div class="fg"><label>Начало</label><input type="date" class="fc" id="f_d1" value="' + toInD(it.ДатаНачала) + '" onchange="onVacStartChange()" /></div><div class="fg"><label>Окончание</label><input type="date" class="fc" id="f_d2" value="' + toInD(it.ДатаОкончания) + '" onchange="onVacEndChange()" /></div></div>' +
      panelCloseTag + '</div>' +
      '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveVac(' + idx + ')">' + saveLbl + '</button></div>';
  }
  m.classList.remove("list-modal", "buy-modal", "buy-item-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "exp-chart-modal", "vac-stats-modal", "rem-modal"); m.classList.add("form-modal");
  document.body.classList.add("form-open");
  refreshFormSummary();
  openModalSheet();
}
function toggleRemField(on) {
  if (on) notifyPermissionRequest();
  refreshFormSummary();
}
function taskQuickDateRowHtml(targetId) {
  var now = getTZNow(), tid = String(targetId || "f_d");
  function chip(label, fn) { return '<button type="button" class="qd-chip" onclick="' + fn + '">' + label + '</button>'; }
  var btns = chip("Сегодня", "setTaskQuickDate(0,'" + tid + "')") + chip("Завтра", "setTaskQuickDate(1,'" + tid + "')") + chip("Через неделю", "setTaskQuickDate(7,'" + tid + "')") + chip("На день", "toggleTaskDayMenu('" + tid + "')");
  var menu = '<div class="day-pick-menu" id="dayMenu_' + tid + '">';
  for (var off = 2; off <= 7; off++) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
    var val = vacDateValStr(d);
    menu += '<button type="button" class="day-pick-opt" onclick="pickTaskQuickDay(\'' + tid + '\',\'' + val + '\')"><span class="day-pick-wd">' + DAYS_RU[d.getDay()] + '</span><span class="day-pick-dt">' + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '</span></button>';
  }
  menu += '</div>';
  return '<div class="quick-date-row">' + btns + '</div>' + menu;
}
function toggleTaskDayMenu(targetId) {
  var m = document.getElementById("dayMenu_" + targetId); if (!m) return;
  var was = m.classList.contains("open");
  document.querySelectorAll(".day-pick-menu.open").forEach(function(x) { x.classList.remove("open"); });
  if (!was) {
    m.classList.add("open");
    var fg = m.closest(".fg");
    var chip = fg ? Array.from(fg.querySelectorAll(".qd-chip")).filter(function(b) { return b.textContent === "На день"; })[0] : null;
    if (chip) {
      var r = chip.getBoundingClientRect();
      var mh = Math.min(260, (m.scrollHeight || 240));
      var top = r.bottom + 6;
      if (top + mh > window.innerHeight - 10) top = Math.max(10, r.top - mh - 6);
      var left = Math.max(8, Math.min(r.left, window.innerWidth - Math.min(240, window.innerWidth - 16) - 8));
      var modalEl = m.closest(".modal");
      var mr = modalEl ? modalEl.getBoundingClientRect() : { left: 0, top: 0 };
      var cs = modalEl ? getComputedStyle(modalEl) : null;
      var hasTf = !!(cs && cs.transform && cs.transform !== "none");
      m.style.top = (hasTf ? top - mr.top : top) + "px";
      m.style.left = (hasTf ? left - mr.left : left) + "px";
    }
  }
}
document.addEventListener("pointerdown", function(e) {
  if (!e.target || !e.target.closest) return;
  if (e.target.closest(".day-pick-menu")) return;
  var chip = e.target.closest(".qd-chip");
  if (chip && chip.textContent === "На день") return;
  document.querySelectorAll(".day-pick-menu.open").forEach(function(x) { x.classList.remove("open"); });
}, true);
function pickTaskQuickDay(targetId, val) {
  var el = document.getElementById(targetId || "f_d"); if (!el) return;
  el.value = val + "T00:00";
  document.querySelectorAll(".day-pick-menu.open").forEach(function(x) { x.classList.remove("open"); });
  cardDirty = true; refreshFormSummary();
}
function setTaskQuickDate(days, targetId) {
  var el = document.getElementById(targetId || "f_d"); if (!el) return;
  var now = getTZNow();
  var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (Number(days) || 0), 0, 0, 0);
  el.value = toInDT(fmtRuDT(d));
  cardDirty = true; refreshFormSummary();
}
function openCreateModal() {
  if (currentTab === "Settings") return;
  if (currentTab === "Expenses") { openCreateExpense(true); return; }
  if (currentTab === "Buy") { createBuyList(false); return; }
  closeAllSwipes();
  var d = getDicts(), tzNow = getTZNow(), now = fmtRuDT(tzNow), newId = genUUID();
  var dayStart = fmtRuDT(new Date(tzNow.getFullYear(), tzNow.getMonth(), tzNow.getDate(), 0, 0, 0));
  if (currentTab === "All" || currentTab === "Today") appData.All.unshift({ Дата: now, ДатаВыполнения: dayStart, ДатаОкончания: "", Категория: "Общее", Исполнитель: appSettings.defEmp || DEFAULT_EMP, ТекстДела: "", Приоритет: "Средний", СтатусДела: "Не начато", Повтор: "", Идентификатор: newId });
  else if (currentTab === "Notes") appData.Notes.unshift({ Период: now, ТекстЗаписи: "", Идентификатор: newId });
  else if (currentTab === "Vacations") { var t = toInD(tzNow); appData.Vacations.unshift({ Дата: now, ДатаНачала: fromInD(t), ДатаОкончания: fromInD(t), Сотрудник: appSettings.defEmp || DEFAULT_EMP, КоличествоДней: 1, Статус: "Черновик", Комментарий: "", Идентификатор: newId }); }
  openEdit(currentTab === "Today" ? "All" : currentTab, 0, true);
}
function saveTask(i) {
  var it = appData.All[i];
  var remCb = document.getElementById("f_rem_on");
  var remOn = !!(remCb && remCb.checked);
  var execVal = fromInDT(document.getElementById("f_d").value);
  var remVal = remOn ? execVal : "";
  if (remOn) notifyPermissionRequest();
  if (remVal !== (it.Напоминание || "")) {
    it.Напоминание = remVal;
    it.НапоминаниеОтправлено = false;
  } else if (!remVal) {
    it.Напоминание = ""; it.НапоминаниеОтправлено = false;
  }
  var taskId = it.Идентификатор || genUUID();
  var oldTaskStatus = it.СтатусДела || "";
  var newTaskStatus = document.getElementById("f_s").value;
  var endEl = document.getElementById("f_end");
  var endVal = endEl && endEl.value ? fromInDT(endEl.value) : "";
  if (endVal && execVal) {
    var exD = parseRuDate(execVal), enD = parseRuDate(endVal);
    if (exD && enD && enD.getTime() <= exD.getTime()) endVal = "";
  }
  var repEl = document.getElementById("f_rep");
  var repVal = repEl ? String(repEl.value || "") : "";
  Object.assign(it, { ДатаВыполнения: execVal, ДатаОкончания: endVal, Повтор: repVal, Категория: document.getElementById("f_c").value, Исполнитель: document.getElementById("f_e").value, ТекстДела: document.getElementById("f_t").value.trim().slice(0, 1000), Приоритет: document.getElementById("f_p").value, СтатусДела: newTaskStatus, Идентификатор: taskId });
  applyTaskListLinks(taskId, taskListDraft || []);
  taskListDraft = [];
  try { syncLinkedFromTask(it); } catch (e0) {}
  var deletedNotes = [];
  if (modalCtx.fromNotes) {
    modalCtx.fromNotes.forEach(function(ni) {
      var nt = appData.Notes[ni];
      if (nt) { nt.Удалена = true; deletedNotes.push(nt); }
    });
    modalCtx.fromNotes = null; modalCtx.createdTasks = null;
  }
  saveSt();
  queueSheetUpsert("All", it);
  deletedNotes.forEach(function(nt) { if (nt && nt.Идентификатор) queueSheetDelete("Notes", nt); });
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  if (newTaskStatus === "Выполнено" && oldTaskStatus !== "Выполнено" && it.Повтор && typeof spawnNextRecurringForTask === "function") {
    try { spawnNextRecurringForTask(it); } catch (eRep) {}
  }
  if (typeof checkDueReminders === "function") checkDueReminders();
  if (newTaskStatus === "Выполнено" && typeof uxCelebrateFrom === "function") { try { uxCelebrateFrom(document.querySelector("#mSheet .m-foot .btn-pri")); } catch (e) {} }
  if (newTaskStatus === "Выполнено" && typeof completeDailyTask === "function") completeDailyTask(taskId);
  cardDirty = false; closeModal(true); saveUiTransition(); showToast("Сохранено");
}
function saveNote(i) {
  var it = appData.Notes[i], dtEl = document.getElementById("f_nd");
  Object.assign(it, { Период: dtEl && dtEl.value ? fromInDT(dtEl.value) : (it.Период || fmtRuDT(getTZNow())), ТекстЗаписи: document.getElementById("f_t").value.trim().slice(0, 1000), Идентификатор: it.Идентификатор || genUUID() });
  saveSt(); queueSheetUpsert("Notes", it); cardDirty = false; closeModal(true); saveUiTransition(); showToast("Сохранено");
}
function saveVac(i) {
  var it = appData.Vacations[i];
  Object.assign(it, { ДатаНачала: fromInD(document.getElementById("f_d1").value), ДатаОкончания: fromInD(document.getElementById("f_d2").value), Сотрудник: document.getElementById("f_e").value, КоличествоДней: Number(document.getElementById("f_n").value) || 0, Статус: document.getElementById("f_s").value, Комментарий: document.getElementById("f_c").value.trim().slice(0, 1000), Идентификатор: it.Идентификатор || genUUID() });
  saveSt(); queueSheetUpsert("Vacations", it); cardDirty = false; closeModal(true); saveUiTransition(); showToast("Сохранено");
}
function removePendingCreatedTasks() {
  if (modalCtx.createdTasks && modalCtx.createdTasks.length) {
    modalCtx.createdTasks.forEach(function(t) { var j = appData.All.indexOf(t); if (j >= 0) appData.All.splice(j, 1); });
  }
  modalCtx.createdTasks = null; modalCtx.fromNotes = null;
}
function discardModalChanges() {
  if (modalCtx.createdTasks && modalCtx.createdTasks.length) removePendingCreatedTasks();
  else if (modalCtx.isNew && modalCtx.sh) appData[modalCtx.sh].splice(modalCtx.idx, 1);
  if (modalCtx.sh === "All") taskListDraft = [];
  cardDirty = false; saveSt();
}
var valuePromptCb = null;
function closeAsk() {
  var ov = document.getElementById("askOv");
  if (ov) ov.classList.remove("show");
  var cb = valuePromptCb; valuePromptCb = null;
  if (cb) { try { cb(null); } catch (e) {} }
}
function openValuePrompt(title, label, initial, placeholder, cb) {
  valuePromptCb = cb || null;
  var ov = document.getElementById("askOv"), sh = document.getElementById("askSheet");
  if (!ov || !sh) { valuePromptCb = null; return; }
  sh.innerHTML = '<div class="m-head"><h2>' + esc(title) + '</h2></div>' +
    '<div class="fg"><label>' + esc(label) + '</label><input type="text" class="fc" id="vp_input" maxlength="200" value="' + esc(initial || "") + '" placeholder="' + esc(placeholder || "") + '" onkeydown="if(event.key===\'Enter\'){event.preventDefault();resolveValuePrompt(true);}" /></div>' +
    '<div class="ask-btns"><button type="button" class="btn btn-pri" onclick="resolveValuePrompt(true)">Сохранить</button><button type="button" class="btn btn-sec" onclick="resolveValuePrompt(false)">Отмена</button></div>';
  ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show");
  var inp = document.getElementById("vp_input");
  if (inp) {
    try { inp.focus(); } catch (e) {}
    try { inp.select(); } catch (e2) {}
    setTimeout(function() { if (document.activeElement !== inp) { try { inp.focus(); } catch (e) {} } }, 60);
  }
}
function resolveValuePrompt(ok) {
  var inp = document.getElementById("vp_input");
  var v = inp ? String(inp.value || "").trim() : (ok ? "clear" : "");
  var cb = valuePromptCb; valuePromptCb = null;
  var ov = document.getElementById("askOv"); if (ov) ov.classList.remove("show");
  if (cb) cb(ok ? v : null);
}
function appendNewOpt(list, label) {
  var out = (list || []).filter(function(x) {
    if (typeof x === "object" && x) return String(x.v) !== "__new__";
    return String(x) !== "__new__";
  }).map(function(x) { return typeof x === "object" ? x : { v: String(x), l: String(x) }; });
  out.push({ v: "__new__", l: label || "+ Новая" });
  return out;
}
function selectDictValue(selectId, dictKey, value, title, label, placeholder, doneFn) {
  var inp = document.getElementById(selectId);
  var prev = inp ? (inp.getAttribute("data-prev") || "") : "";
  if (value !== "__new__") {
    if (typeof doneFn === "function") doneFn(value);
    return;
  }
  openValuePrompt(title, label, "", placeholder, function(name) {
    if (name) {
      addDictValue(dictKey, name);
      setSelectValue(selectId, name);
      if (document.body.classList.contains("form-open")) cardDirty = true;
      if (typeof doneFn === "function") doneFn(name);
    } else {
      setSelectValue(selectId, prev);
      if (typeof doneFn === "function") doneFn(prev);
    }
  });
}
function onTaskCategorySelect(value) {
  selectDictValue("f_c", "categories", value, "Новая категория", "Название категории", "Например: Работа", function() { cardDirty = true; refreshFormSummary(); });
}
function taskEmpFieldHtml(id, current, d) {
  var opts = [{ v: "", l: "Без сотрудника" }].concat(appendNewOpt((d && d.employees) || [], "Новый исполнитель"));
  var val = String(current || "").trim();
  return '<div class="emp-select-wrap' + (val ? " has-val" : "") + '" id="wrap_' + id + '">' +
    buildSelect(id, opts, val, "onTaskEmpSelect(value)", "", "employees") +
    '<button type="button" class="emp-clear" title="Без сотрудника" aria-label="Очистить сотрудника" onclick="clearTaskEmp(\'' + id + '\')">' + X_SVG + '</button></div>';
}
function syncTaskEmpClear(selectId) {
  var inp = document.getElementById(selectId || "f_e"), w = document.getElementById("wrap_" + (selectId || "f_e"));
  if (inp && w) w.classList.toggle("has-val", !!String(inp.value || "").trim());
}
function clearTaskEmp(selectId) {
  selectId = selectId || "f_e";
  var inp = document.getElementById(selectId); if (!inp) return;
  setSelectValue(selectId, "");
  syncTaskEmpClear(selectId);
  cardDirty = true;
  refreshFormSummary();
}
function onTaskEmpSelect(value) {
  selectDictValue("f_e", "employees", value, "Новый исполнитель", "Имя исполнителя", "Например: Иван", function() {
    syncTaskEmpClear("f_e");
    cardDirty = true;
    refreshFormSummary();
  });
}
function onSettingsEmpSelect(value) {
  selectDictValue("s_emp", "employees", value, "Новый исполнитель", "Имя исполнителя", "Например: Иван", function(v) {
    appSettings.defEmp = v || "";
    saveCfg();
  });
}
function onExpenseTypeSelect(value) {
  var inp = document.getElementById("er_type");
  var prev = inp ? (inp.getAttribute("data-prev") || "") : "";
  if (value !== "__new__") { onExpTypeChange(value); return; }
  openValuePrompt("Новый вид расхода", "Название вида расхода", "", "Например: Кафе", function(name) {
    if (name) { addDictValue("expenseTypes", name); setExpTypeVal(name); }
    else setExpTypeVal(prev);
  });
}
function askSaveChanges() {
  var ov = document.getElementById("askOv"), sh = document.getElementById("askSheet");
  if (!ov || !sh) return;
  sh.innerHTML = '<div class="m-head"><h2>Сохранить изменения?</h2></div>' +
    '<p class="ask-txt">В карточке есть несохранённые изменения.</p>' +
    '<div class="ask-btns"><button type="button" class="btn btn-pri" onclick="resolveAsk(\'save\')">Сохранить</button>' +
    '<button type="button" class="btn btn-sec" onclick="resolveAsk(\'discard\')">Не сохранять</button>' +
    '<button type="button" class="btn btn-sec" onclick="resolveAsk(\'cancel\')">Отмена</button></div>';
  ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show");
}
function resolveAsk(choice) {
  closeAsk();
  if (choice === "save") {
    if (modalCtx.sh === "Expenses") saveExpenseDoc();
    else if (modalCtx.sh === "All") saveTask(modalCtx.idx);
    else if (modalCtx.sh === "Notes") saveNote(modalCtx.idx);
    else if (modalCtx.sh === "Buy") saveBuyList();
    else saveVac(modalCtx.idx);
  } else if (choice === "discard") {
    if (modalCtx.sh === "Expenses") { discardExpenseDoc(); return; }
    if (modalCtx.sh === "Buy") { discardBuyList(); return; }
    discardModalChanges(); closeModal(true); saveUiTransition();
  }
}
function attemptCloseModal() {
  var ask = document.getElementById("askOv");
  if (ask && ask.classList.contains("show")) return;
  if (expCtx.mode === "row") { returnToExpenseDoc(); return; }
  if (modalCtx.sh === "Expenses") {
    if (cardDirty) { askSaveChanges(); return; }
    discardExpenseDoc(); return;
  }
  if (modalCtx.sh === "Buy") { attemptCloseBuy(); return; }
  if (cardDirty && modalCtx.sh) { askSaveChanges(); return; }
  if (modalCtx.isNew && modalCtx.sh) {
    discardModalChanges(); closeModal(true); saveUiTransition(); return;
  }
  cardDirty = false; closeModal(true);
}
function clearAll() {
  var ov = document.getElementById("askOv"), sh = document.getElementById("askSheet");
  if (!ov || !sh) return;
  sh.innerHTML = '<div class="m-head"><h2>Очистить кэш?</h2></div><p class="ask-txt">Локальные данные будут удалены. Google Таблица не изменится.</p><div class="ask-btns"><button type="button" class="btn btn-del" onclick="confirmClearAll(true)">Очистить кэш</button><button type="button" class="btn btn-sec" onclick="confirmClearAll(false)">Отмена</button></div>';
  ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show");
}
function confirmClearAll(ok) {
  var ov = document.getElementById("askOv"); if (ov) ov.classList.remove("show");
  if (!ok) return;
  appData = JSON.parse(JSON.stringify(EMPTY));
  ["md_data", "md_sheet_ts", "md_sync_ts", "md_sync_history", "md_conflicts", "md_visits"].forEach(function(k) { try { localStorage.removeItem(k); } catch (e) {} });
  renderCurrentTab(); showToast("Кэш очищен");
}
/* ---------- Связи списков с делами ---------- */
var taskListDraft = [];
function normalizeLinkIds(v) {
  if (typeof parseBuyLinks === "function") return parseBuyLinks(v);
  if (Array.isArray(v)) return v.map(function(x) { return String(x || "").trim(); }).filter(function(x) { return !!x; });
  return String(v || "").split(/[;,\r\n]+/).map(function(x) { return x.trim(); }).filter(function(x) { return !!x; });
}
function pluralRu(n, forms) {
  n = Math.abs(Number(n) || 0) % 100;
  var n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}
function listTitle(l) { return String(l && l.Название || "").trim() || "Новый список"; }
function taskTitle(t) { return String(t && t.ТекстДела || "").trim() || "Без названия"; }
function findBuyListById(id) {
  id = String(id || "");
  if (!id) return null;
  var arr = appData.Buy || [];
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) return arr[i];
  return null;
}
function findTaskById(id) {
  id = String(id || "");
  if (!id) return null;
  var arr = appData.All || [];
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) return arr[i];
  return null;
}
function openLinkedBuyListById(id, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  id = String(id || "");
  var arr = appData.Buy || [];
  var found = -1;
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) { found = i; break; }
  if (found < 0) { showToast("Список не найден"); return; }
  var wasOpen = document.body.classList.contains("modal-open");
  if (wasOpen && modalCtx && modalCtx.sh === "All" && cardDirty && !modalCtx.isNew && typeof saveTask === "function") {
    saveTask(modalCtx.idx);
    setTimeout(function() { closeAllSwipes(); openBuyList(found, false); }, 420);
    return;
  }
  if (wasOpen && modalCtx && modalCtx.sh === "Buy" && buyCtx && buyCtx.draft && typeof autoSaveBuyListDraft === "function") {
    try { autoSaveBuyListDraft(); } catch (e) {}
    buyCtx.mode = null;
  }
  closeAllSwipes(); openBuyList(found, false);
}
function openLinkedTaskById(id, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  id = String(id || "");
  var arr = appData.All || [];
  var found = -1;
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === id) { found = i; break; }
  if (found < 0) { showToast("Дело не найдено"); return; }
  var wasOpen = document.body.classList.contains("modal-open");
  if (wasOpen && modalCtx && (modalCtx.sh === "Buy" || (buyCtx && buyCtx.mode === "list" && buyCtx.draft))) {
    try { syncBuyDraftFields(); autoSaveBuyListDraft(); } catch (e) {}
    buyCtx.mode = null;
  }
  if (wasOpen && modalCtx && modalCtx.sh === "All" && cardDirty && !modalCtx.isNew && found !== modalCtx.idx && typeof saveTask === "function") {
    saveTask(modalCtx.idx);
    setTimeout(function() { closeAllSwipes(); openEdit("All", found); }, 420);
    return;
  }
  closeAllSwipes(); openEdit("All", found);
}
function taskLinkedLineFromIds(ids) {
  var listIds = normalizeLinkIds(ids);
  if (!listIds.length) return "";
  return listIds.map(function(id) {
    var l = findBuyListById(id);
    if (!l) return "";
    var lid = String(l.Идентификатор || "");
    return '<button type="button" class="link-hyper" onclick="openLinkedBuyListById(\'' + esc(lid) + '\',event)" title="Открыть список">📋 ' + esc(listTitle(l)) + '</button>';
  }).join("");
}
function taskLinkedLineHtml(taskId) {
  return taskLinkedLineFromIds(linkedListsForTask(taskId).map(function(l) { return l.Идентификатор; }));
}
function refreshTaskLinkedLine() {
  var host = document.getElementById("taskLinkedLine");
  if (!host || !modalCtx || modalCtx.sh !== "All") return;
  host.innerHTML = taskLinkedLineFromIds(taskListDraft);
}
function taskSwitchBtnHtmlFromIds(ids) {
  var listIds = normalizeLinkIds(ids);
  if (!listIds.length) return "";
  var first = findBuyListById(listIds[0]);
  if (!first) return "";
  var lid = String(first.Идентификатор || "");
  var ico = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19"/></svg>';
  return '<button type="button" class="close-round link-switch-btn" title="Открыть список" aria-label="Открыть список" onclick="openLinkedBuyListById(\'' + esc(lid) + '\',event)">' + ico + '</button>';
}
function taskSwitchBtnHtml(taskId) {
  return taskSwitchBtnHtmlFromIds(linkedListsForTask(taskId).map(function(l) { return l.Идентификатор; }));
}
function refreshTaskSwitchBtn() {
  var slot = document.getElementById("taskSwitchSlot");
  if (!slot || !modalCtx || modalCtx.sh !== "All") return;
  slot.innerHTML = taskSwitchBtnHtmlFromIds(taskListDraft);
}
function taskStatusToBuyStatus(st) { return st === "Выполнено" ? "Завершен" : st === "Отменено" ? "Отменен" : "В работе"; }
function buyStatusToTaskStatus(st, curTaskStatus) {
  if (st === "Завершен") return "Выполнено";
  if (st === "Отменен") return "Отменено";
  return (curTaskStatus === "Выполнено" || curTaskStatus === "Отменено") ? "Не начато" : curTaskStatus;
}
function syncLinkedFromTask(task) {
  if (!task || !task.Идентификатор) return;
  var tid = String(task.Идентификатор);
  var lists = linkedListsForTask(tid), changed = 0;
  lists.forEach(function(l) {
    var ch = false;
    if (task.ДатаВыполнения && l.Дата !== task.ДатаВыполнения) { l.Дата = task.ДатаВыполнения; ch = true; }
    var bs = taskStatusToBuyStatus(task.СтатусДела);
    if (l.Статус !== bs) { l.Статус = bs; ch = true; }
    if (ch) { changed++; queueSheetUpsert("Buy", l); }
  });
  if (changed) saveSt();
  return changed;
}
function syncLinkedFromList(listOrId) {
  var list = null;
  if (listOrId && typeof listOrId === "object") {
    list = listOrId.Идентификатор ? findBuyListById(String(listOrId.Идентификатор)) || listOrId : listOrId;
  } else {
    list = findBuyListById(String(listOrId || ""));
  }
  if (!list) return 0;
  var ids = normalizeLinkIds(list.Дела);
  if (!ids.length) return 0;
  var changed = 0;
  (appData.All || []).forEach(function(t) {
    if (!t || ids.indexOf(String(t.Идентификатор || "")) < 0) return;
    var ch = false;
    if (list.Дата && t.ДатаВыполнения !== list.Дата) { t.ДатаВыполнения = list.Дата; ch = true; }
    var oldTsLink = t.СтатусДела;
    var ts = buyStatusToTaskStatus(list.Статус, t.СтатусДела);
    if (t.СтатусДела !== ts) { t.СтатусДела = ts; ch = true; }
    if (ch) { changed++; queueSheetUpsert("All", t); }
    if (oldTsLink !== "Выполнено" && ts === "Выполнено" && t.Повтор && typeof spawnNextRecurringForTask === "function") { try { spawnNextRecurringForTask(t); } catch (eRS) {} }
  });
  if (changed) saveSt();
  return changed;
}
function linkedListsForTask(taskId) {
  taskId = String(taskId || "");
  if (!taskId) return [];
  return (appData.Buy || []).filter(function(l) { return l && normalizeLinkIds(l.Дела).indexOf(taskId) >= 0; });
}
function getTaskListIds(taskId) {
  return linkedListsForTask(taskId).map(function(l) { return String(l.Идентификатор || ""); }).filter(function(x) { return !!x; });
}
function linkedTasksForList(listOrId) {
  var list = typeof listOrId === "object" && listOrId ? listOrId : findBuyListById(listOrId);
  if (!list) return [];
  var ids = normalizeLinkIds(list.Дела);
  if (!ids.length) return [];
  return (appData.All || []).filter(function(t) { return t && ids.indexOf(String(t.Идентификатор || "")) >= 0; });
}
function newBuyListObject(title, dateStr) {
  return { Идентификатор: genUUID(), Название: String(title || "").trim() || "Новый список", Дата: dateStr || "", Статус: "В работе", Напоминание: "", НапоминаниеОтправлено: false, Дела: [], Товары: [] };
}
function taskListOptions() {
  return (appData.Buy || []).filter(function(l) { return l && l.Идентификатор; }).map(function(l) {
    return { v: String(l.Идентификатор), l: listTitle(l) };
  }).sort(function(a, b) { return a.l.localeCompare(b.l, "ru"); });
}
function buyTaskOptions() {
  return (appData.All || []).filter(function(t) { return t && t.Идентификатор; }).map(function(t) {
    return { v: String(t.Идентификатор), l: taskTitle(t) };
  }).sort(function(a, b) { return a.l.localeCompare(b.l, "ru"); });
}
function linkChipsHtml(ids, labelFn, removeFn, openFn) {
  return normalizeLinkIds(ids).map(function(id) {
    var label = String(labelFn(id) || id || "").trim() || "Без названия";
    var shortLabel = label.length > 70 ? label.slice(0, 68) + "…" : label;
    var btn = removeFn ? '<button type="button" class="link-chip-x" onclick="event.stopPropagation();' + removeFn + '(\'' + esc(id) + '\')" aria-label="Убрать" title="Убрать">×</button>' : "";
    var txt = openFn ? '<span class="link-chip-txt" role="button" style="cursor:pointer" onclick="' + openFn + '(\'' + esc(id) + '\',event)">' + esc(shortLabel) + '</span>' : '<span>' + esc(shortLabel) + '</span>';
    return '<span class="link-chip" title="' + esc(label) + '">' + txt + btn + '</span>';
  }).join("");
}
function taskListChipsHtml(ids) {
  return linkChipsHtml(ids, function(id) { var l = findBuyListById(id); return l ? listTitle(l) : "Список не найден"; }, "removeTaskListDraft", "openLinkedBuyListById");
}
function buyTasksChipsHtml(ids) {
  return linkChipsHtml(ids, function(id) { var t = findTaskById(id); return t ? taskTitle(t) : "Дело не найдено"; }, "removeBuyTaskDraft", "openLinkedTaskById");
}
function taskListsFieldHtml() {
  return buildMultiSelect("f_lists_csel", taskListOptions(), taskListDraft, "toggleTaskListDraft", "createTaskListFromModal", "+ Новый список", "Списки не выбраны", "taskListsChips") +
    '<div class="multi-chips" id="taskListsChips">' + taskListChipsHtml(taskListDraft) + '</div>';
}
function refreshTaskListsField() {
  var host = document.getElementById("taskListsField");
  if (host) host.innerHTML = taskListsFieldHtml();
  refreshTaskLinkedLine();
  refreshTaskSwitchBtn();
}
function refreshTaskListChips() {
  var host = document.getElementById("taskListsChips");
  if (host) host.innerHTML = taskListChipsHtml(taskListDraft);
  refreshTaskLinkedLine();
  refreshTaskSwitchBtn();
}
function toggleTaskListDraft(listId, selected) {
  listId = String(listId || "");
  if (!listId) return;
  if (!Array.isArray(taskListDraft)) taskListDraft = [];
  var i = taskListDraft.indexOf(listId);
  if (selected && i < 0) taskListDraft.push(listId);
  else if (!selected && i >= 0) taskListDraft.splice(i, 1);
  cardDirty = true;
  refreshTaskListChips();
  refreshFormSummary();
}
function removeTaskListDraft(listId) {
  listId = String(listId || "");
  if (!Array.isArray(taskListDraft)) taskListDraft = [];
  taskListDraft = taskListDraft.filter(function(x) { return String(x) !== listId; });
  cardDirty = true;
  refreshTaskListsField();
  refreshFormSummary();
}
function createTaskListFromModal(prefill) {
  openValuePrompt("Новый список", "Название списка", String(prefill || "").trim().slice(0, 200), "Например: В дорогу, Документы", function(name) {
    if (name === null) return;
    var title = String(name || "").trim().slice(0, 200) || "Новый список";
    if (!Array.isArray(appData.Buy)) appData.Buy = [];
    var list = newBuyListObject(title, "");
    appData.Buy.unshift(list);
    if (!Array.isArray(taskListDraft)) taskListDraft = [];
    if (taskListDraft.indexOf(list.Идентификатор) < 0) taskListDraft.push(list.Идентификатор);
    saveSt();
    queueSheetUpsert("Buy", list);
    cardDirty = true;
    refreshTaskListsField();
    refreshFormSummary();
    showToast("Список создан");
  });
}
function applyTaskListLinks(taskId, selectedIds) {
  taskId = String(taskId || "");
  if (!taskId) return 0;
  var selected = normalizeLinkIds(selectedIds);
  var changed = 0;
  if (!Array.isArray(appData.Buy)) appData.Buy = [];
  appData.Buy.forEach(function(l) {
    if (!l || !l.Идентификатор) return;
    var ids = normalizeLinkIds(l.Дела);
    var has = ids.indexOf(taskId) >= 0;
    var want = selected.indexOf(String(l.Идентификатор)) >= 0;
    if (want && !has) {
      ids.push(taskId);
      l.Дела = ids;
      changed++;
      queueSheetUpsert("Buy", l);
    } else if (!want && has) {
      l.Дела = ids.filter(function(x) { return x !== taskId; });
      changed++;
      queueSheetUpsert("Buy", l);
    } else if (!Array.isArray(l.Дела)) {
      l.Дела = ids;
    }
  });
  return changed;
}
function buyTasksFieldHtml() {
  var d = buyCtx && buyCtx.draft;
  var ids = normalizeLinkIds(d && d.Дела);
  return buildMultiSelect("buy_tasks_csel", buyTaskOptions(), ids, "toggleBuyTaskDraft", "createBuyTaskFromListModal", "+ Новое дело", "Дела не выбраны", "buyTasksChips") +
    '<div class="multi-chips" id="buyTasksChips">' + buyTasksChipsHtml(ids) + '</div>';
}
function refreshBuyTasksField() {
  var host = document.getElementById("buyTasksField");
  if (host) host.innerHTML = buyTasksFieldHtml();
}
function refreshBuyTaskChips() {
  var host = document.getElementById("buyTasksChips");
  if (host && buyCtx && buyCtx.draft) host.innerHTML = buyTasksChipsHtml(normalizeLinkIds(buyCtx.draft.Дела));
}
function buyLinkedLineInnerHtml(list) {
  var ids = normalizeLinkIds(list && list.Дела);
  if (!ids.length) return "";
  return linkChipsHtml(ids, function(id) { var t = findTaskById(id); return t ? taskTitle(t) : "Дело не найдено"; }, "", "openLinkedTaskById");
}
function refreshBuyLinkedLine() {
  var host = document.getElementById("buyLinkedLine");
  if (host && buyCtx && buyCtx.draft) host.innerHTML = buyLinkedLineInnerHtml(buyCtx.draft);
}
function toggleBuyTaskDraft(taskId, selected) {
  taskId = String(taskId || "");
  if (!taskId || !buyCtx || !buyCtx.draft) return;
  if (!Array.isArray(buyCtx.draft.Дела)) buyCtx.draft.Дела = [];
  var ids = normalizeLinkIds(buyCtx.draft.Дела);
  var i = ids.indexOf(taskId);
  if (selected && i < 0) ids.push(taskId);
  else if (!selected && i >= 0) ids.splice(i, 1);
  buyCtx.draft.Дела = ids;
  cardDirty = true;
  refreshBuyTaskChips();
  refreshBuyLinkedLine();
}
function removeBuyTaskDraft(taskId) {
  taskId = String(taskId || "");
  if (!buyCtx || !buyCtx.draft) return;
  buyCtx.draft.Дела = normalizeLinkIds(buyCtx.draft.Дела).filter(function(x) { return x !== taskId; });
  cardDirty = true;
  refreshBuyTasksField();
  refreshBuyLinkedLine();
}
function createBuyTaskFromListModal(prefill) {
  openValuePrompt("Новое дело", "Текст дела", String(prefill || "").trim().slice(0, 1000), "Например: Взять загранпаспорт и билеты", function(name) {
    if (name === null) return;
    var text = String(name || "").trim().slice(0, 1000) || "Новое дело";
    var tz0 = getTZNow(), now = fmtRuDT(tz0), day0 = fmtRuDT(new Date(tz0.getFullYear(), tz0.getMonth(), tz0.getDate(), 0, 0, 0));
    var task = { Дата: now, ДатаВыполнения: day0, Категория: "Общее", Исполнитель: appSettings.defEmp || DEFAULT_EMP, ТекстДела: text, Приоритет: "Средний", СтатусДела: "Не начато", Напоминание: "", НапоминаниеОтправлено: false, Идентификатор: genUUID() };
    if (!Array.isArray(appData.All)) appData.All = [];
    appData.All.unshift(task);
    queueSheetUpsert("All", task);
    if (!buyCtx || !buyCtx.draft) return;
    if (!Array.isArray(buyCtx.draft.Дела)) buyCtx.draft.Дела = [];
    var ids = normalizeLinkIds(buyCtx.draft.Дела);
    if (ids.indexOf(String(task.Идентификатор)) < 0) ids.push(String(task.Идентификатор));
    buyCtx.draft.Дела = ids;
    saveSt();
    cardDirty = true;
    refreshBuyTasksField();
    refreshBuyLinkedLine();
    showToast("Дело создано");
  });
}
/* ---------- Списки ---------- */
var buyCtx = { draft: null, idx: -1, isNew: false, mode: null, itemIdx: -1, itemNew: false, itemDraft: null, quickPlace: "", quickUnit: "", quickQty: 1, addPanelOpen: false };
var buyRowSel = new Set();
var buyPending = {};
var BUY_CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
var BUY_UNIT_DEFAULTS = [{ v: "шт", l: "шт" }, { v: "кг", l: "кг" }, { v: "упак", l: "упаковка" }];
function buyUnitLabel(u) {
  u = String(u || "").trim();
  if (u === "упак" || u === "упаковка") return "упаковка";
  return u;
}
function buyUnitOptions(current) {
  var seen = {}, out = [{ v: "", l: "— Пусто —" }];
  function add(v, l) {
    v = String(v || "").trim(); if (!v || v === "__new__") return;
    var k = v.toLowerCase().replace(/ё/g, "е"); if (k === "упаковка") k = "упак";
    if (seen[k]) return; seen[k] = 1;
    out.push({ v: v, l: l || buyUnitLabel(v) });
  }
  BUY_UNIT_DEFAULTS.forEach(function(o) { add(o.v, o.l); });
  ((appSettings.dicts && appSettings.dicts.buyUnits) || []).forEach(function(u) { add(u); });
  if (current && current !== "__new__") add(current);
  out.push({ v: "__new__", l: "Новая единица" });
  return out;
}
function buyStatusClass(st) {
  return st === "В работе" ? "c-blu" : st === "Завершен" ? "c-grn" : st === "Отменен" ? "c-red" : "c-gry";
}
function buyQtyText(x) {
  x = x || {};
  var q = Number(x.Количество) || 0;
  var qs = Math.abs(q - Math.round(q)) < 0.001 ? String(Math.round(q)) : String(round2(q)).replace(".", ",");
  var unit = buyUnitLabel(x.Единица);
  return qs + (unit ? " " + unit : "");
}
function buyItemState(x) {
  if (!x) return "normal";
  if (x.Отменено) return "canceled";
  if (x.Куплено) return "bought";
  return "normal";
}
function buySortedGroups(list) {
  var items = (list && list.Товары) || [], unb = [], boughtList = [], canceledList = [];
  items.forEach(function(x, i) {
    var rec = { x: x, i: i };
    var st = buyItemState(x);
    if (st === "bought") boughtList.push(rec);
    else if (st === "canceled") canceledList.push(rec);
    else unb.push(rec);
  });
  function byName(a, b) { return String(a.x.Товар || "").localeCompare(String(b.x.Товар || ""), "ru"); }
  unb.sort(byName); boughtList.sort(byName); canceledList.sort(byName);
  var map = {}, names = [];
  unb.forEach(function(rec) {
    var place = String(rec.x.Место || "").trim() || "Без группы";
    if (!map[place]) { map[place] = []; names.push(place); }
    map[place].push(rec);
  });
  names.sort(function(a, b) {
    if (a === "Без группы") return 1;
    if (b === "Без группы") return -1;
    return a.localeCompare(b, "ru");
  });
  return { groups: names.map(function(n) { return { place: n, items: map[n] }; }), bought: boughtList, canceled: canceledList, total: items.length };
}
function cardBuy(it) {
  var items = it.Товары || [], total = items.length, bought = items.filter(function(x) { return x && x.Куплено && !x.Отменено; }).length;
  var p = it.Дата ? '<span class="pill c-amb">' + fmtDate(it.Дата) + '</span>' : '<span class="pill c-gry">Без даты</span>';
  p += '<span class="pill ' + buyStatusClass(it.Статус) + '">' + esc(it.Статус && it.Статус !== "Черновик" ? it.Статус : "В работе") + '</span>';
  var ltasks = linkedTasksForList(it.Идентификатор);
  if (ltasks.length) {
    ltasks.forEach(function(t) {
      var tid = String(t.Идентификатор || "");
      p += '<button type="button" class="pill c-grn wrap link-pill" onclick="openLinkedTaskById(\'' + esc(tid) + '\',event)" title="Открыть дело">📋 ' + esc(taskTitle(t)) + '</button>';
    });
  }
  if (it.Напоминание) p += reminderPillHtml("Buy", String(it.Идентификатор || ""));
  var done = it.Статус === "Завершен" || it.Статус === "Отменен";
  var cntHtml = '<div class="buy-card-count' + (bought ? "" : " zero") + '" title="Выполнено в списке">' + BUY_CHECK_SVG + '<span>' + bought + ' из ' + total + '</span></div>';
  return wrapSwipe('<div class="buy-card-top"><div class="card-title">' + esc(it.Название || "Новый список") + '</div>' + cntHtml + '</div><div class="pills">' + p + '</div>', "Buy", it._i, done, selectedSet.has(it._i), "");
}
function renderBuyDayStacks(items) {
  var order = [], map = {};
  (items || []).forEach(function(it) {
    var d = it.Дата ? parseRuDate(it.Дата) : null;
    var dk = d ? toInD(d) : "nodate";
    if (!map[dk]) { map[dk] = []; order.push(dk); }
    map[dk].push(it);
  });
  return order.map(function(dk) {
    var arr = map[dk];
    var itemsHtml = arr.map(cardBuy);
    return cardStackHtml("Buy|day|" + dk, dk, arr.length, itemsHtml, "day-stack");
  }).join("");
}
function buySectionHtml(cls, title, items, collapsed, toggleFn) {
  var notifyActive = typeof quickFilter !== "undefined" && quickFilter.indexOf("notify") !== -1;
  var col = notifyActive ? false : collapsed;
  return '<section class="exp-group ' + cls + (col ? " collapsed" : "") + '"><div class="grp-date-wrap"><div class="grp-date exp-group-date ' + cls + '-date ' + (col ? "collapsed" : "") + '" onclick="' + toggleFn + '()"><span class="grp-date-title">' + title + '</span><span class="exp-group-count">' + items.length + '</span></div><div class="grp-body ' + (col ? "collapsed" : "") + '"><div class="grp-body-in"><div class="grid">' + renderBuyDayStacks(items) + '</div></div></div></div></section>';
}
function renderBuyLists(list) {
  var now = getTZNow(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var today = [], future = [], past = [], general = [];
  list.forEach(function(it) {
    var d = it.Дата ? parseRuDate(it.Дата) : null;
    if (!d) { general.push(it); return; }
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (d0 === t0) today.push(it); else if (d0 > t0) future.push(it); else past.push(it);
  });
  var todayDateTxt = fmtDateWithWeekday(fmtRuDT(now)).replace(/^Сегодня,\s*/i, "");
  var html = '<section class="exp-today buy-today' + (today.length ? '' : ' exp-today-emptybar') + '"><div class="exp-today-head"><div class="exp-today-head-l"><div class="exp-today-title">Сегодня <span class="exp-rows-cnt">' + today.length + '</span></div></div><div class="exp-today-head-r"><div class="exp-today-date exp-today-date-r">' + esc(todayDateTxt) + '</div><button type="button" class="exp-today-add" onclick="createBuyList(true)" title="Добавить список на сегодня" aria-label="Добавить список на сегодня">' + PLUS_SVG + '</button></div></div>';
  if (today.length) html += '<div class="grid exp-today-grid">' + renderBuyDayStacks(today) + '</div>';
  html += '</section>';
  if (future.length) html += buySectionHtml("exp-future", "Будущие списки", future, expFutureCollapsed, "toggleExpFuture");
  if (past.length) html += buySectionHtml("exp-past", "Прошлые списки", past, expPastCollapsed, "toggleExpPast");
  if (general.length) html += buySectionHtml("exp-general", "Общие списки", general, expGeneralCollapsed, "toggleExpGeneral");
  return html;
}
function createBuyList(todayOnly) {
  closeAllSwipes();
  var now = getTZNow();
  var dateStr = todayOnly ? fmtRuDT(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)) : "";
  var newBuy = newBuyListObject("Новый список", dateStr);
  if (!Array.isArray(appData.Buy)) appData.Buy = [];
  appData.Buy.unshift(newBuy);
  saveSt();
  openBuyList(0, true);
}
function copyBuyList(idx) {
  var src = appData.Buy && appData.Buy[idx]; if (!src) return;
  var cp = JSON.parse(JSON.stringify(src));
  cp.Идентификатор = genUUID();
  cp.Название = listTitle(cp) + " (копия)";
  cp.Дела = [];
  (cp.Товары || []).forEach(function(x) { x.Идентификатор = genUUID(); });
  appData.Buy.unshift(cp);
  saveSt(); queueSheetUpsert("Buy", cp);
  animateListChange(function() { renderCurrentTab(); });
  showToast("Скопировано");
}
function openBuyList(idx, isNewFlag) {
  closeAllSwipes();
  var src = appData.Buy && appData.Buy[idx]; if (!src) return;
  clearBuyPendingTimers();
  buyRowSel.clear();
  buyCtx.draft = JSON.parse(JSON.stringify(src));
  if (!Array.isArray(buyCtx.draft.Товары)) buyCtx.draft.Товары = [];
  if (!Array.isArray(buyCtx.draft.Дела)) buyCtx.draft.Дела = normalizeLinkIds(buyCtx.draft.Дела);
  else buyCtx.draft.Дела = normalizeLinkIds(buyCtx.draft.Дела);
  buyCtx.draft.Товары.forEach(function(x) {
    if (!x.Идентификатор) x.Идентификатор = genUUID();
    if (x.Отменено) x.Куплено = false;
  });
  if (!buyCtx.draft.Статус || buyCtx.draft.Статус === "Черновик") buyCtx.draft.Статус = "В работе";
  buyCtx.idx = idx; buyCtx.isNew = !!isNewFlag; buyCtx.mode = "list";
  buyCtx.itemDraft = null; buyCtx.itemIdx = -1; buyCtx.itemNew = false;
  buyCtx.quickPlace = ""; buyCtx.quickUnit = ""; buyCtx.quickQty = 1; buyCtx.addPanelOpen = false;
  modalCtx = { sh: "Buy", idx: idx, isNew: !!isNewFlag };
  cardDirty = false;
  renderBuyListModal(false);
  openModalSheet();
}
function getBuyPlaces(extra) {
  var seen = {}, out = [];
  function add(v) { v = String(v || "").trim(); if (!v || v === "__new__") return; var k = v.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(v); }
  ((appSettings.dicts && appSettings.dicts.buyPlaces) || []).forEach(add);
  (appData.Buy || []).forEach(function(l) { (l.Товары || []).forEach(function(x) { add(x.Место); }); });
  (buyCtx.draft && buyCtx.draft.Товары || []).forEach(function(x) { add(x.Место); });
  add(extra);
  out.sort(function(a, b) { return a.localeCompare(b, "ru"); });
  return out;
}
function buyPlaceOptions(extra) {
  var opts = [{ v: "", l: "Без группы" }];
  getBuyPlaces(extra).forEach(function(p) { opts.push({ v: p, l: p }); });
  opts.push({ v: "__new__", l: "Новая группа" });
  return opts;
}
function buyRowHtml(x, idx) {
  var st = buyItemState(x);
  var bought = st === "bought", canceled = st === "canceled";
  var id = x.Идентификатор || "";
  var selected = buyRowSel.has(id);
  var checkIco = canceled ? SW_ICONS.cancel : BUY_CHECK_SVG;
  var cls = "buy-row" + (bought ? " bought" : "") + (canceled ? " canceled" : "") + (selected ? " selected" : "");
  return '<div class="buy-row-wrap" data-brow="' + idx + '" data-buid="' + esc(id) + '">' +
    '<div class="buy-row-acts left"><button type="button" class="buy-row-btn cancel" title="Отменить пункт" aria-label="Отменить пункт" onclick="cancelBuyItem(' + idx + ',event)"><span>' + SW_ICONS.cancel + '</span></button><button type="button" class="buy-row-btn del" title="Удалить пункт" aria-label="Удалить пункт" onclick="deleteBuyItem(' + idx + ',event)"><span>' + SW_ICONS.trash + '</span></button></div>' +
    '<div class="buy-row-acts right"><button type="button" class="buy-row-btn copy" title="Копировать пункт" aria-label="Копировать пункт" onclick="copyBuyItem(' + idx + ',event)"><span>' + SW_ICONS.copyExp + '</span></button><button type="button" class="buy-row-btn bought" title="Выполнить" aria-label="Выполнить" onclick="buyBoughtItem(' + idx + ',event)"><span>' + SW_ICONS.done + '</span></button></div>' +
    '<div class="' + cls + '" data-bidx="' + idx + '">' +
      '<button type="button" class="buy-check' + (bought ? " on" : "") + (canceled ? " canceled" : "") + '" onclick="toggleBuyItem(' + idx + ',event)" aria-label="Выполнить" title="' + (canceled ? "Вернуть" : bought ? "Снять выполнение" : "Выполнить") + '">' + checkIco + '</button>' +
      '<div class="buy-row-main"><div class="buy-row-name">' + esc(x.Товар || "Без названия") + '</div><div class="buy-row-qty">' + esc(buyQtyText(x)) + '</div></div>' +
    '</div></div>';
}
function renderBuyListModal(animate, focusQuick) {
  if (!buyCtx.draft) return;
  var m = document.getElementById("mSheet"); if (!m) return;
  var scrollHost = document.getElementById("buyScrollWrap"), keepScroll = scrollHost ? scrollHost.scrollTop : 0;
  var oldRects = {};
  if (animate) {
    document.querySelectorAll("#buyRowsList .buy-row-wrap[data-buid]").forEach(function(el) {
      oldRects[el.getAttribute("data-buid")] = el.getBoundingClientRect();
    });
  }
  var qEl = document.getElementById("bi_quick");
  var keepQuick = qEl ? qEl.value : "";
  var activeWasQuick = !!(qEl && document.activeElement === qEl);
  var data = buySortedGroups(buyCtx.draft);
  var rowsHtml = "";
  var listKey = String((buyCtx.draft && buyCtx.draft.Идентификатор) || "");
  var allDraftGoods = (buyCtx.draft && buyCtx.draft.Товары) || [];
  data.groups.forEach(function(g) {
    var showHdr = g.place !== "Без группы" || data.groups.length > 1;
    var hdrHtml = showHdr ? '<div class="buy-group-hdr"><span>' + esc(g.place) + '</span><span class="exp-group-count">' + g.items.length + '</span></div>' : "";
    var itemsHtml = g.items.map(function(r) { return buyRowHtml(r.x, r.i); }).join("");
    rowsHtml += hdrHtml + '<div class="buy-group-rows">' + itemsHtml + '</div>';
  });
  if (data.bought.length) rowsHtml += '<div class="buy-group-hdr bought-hdr"><span>Выполнено</span><span class="exp-group-count">' + data.bought.length + '</span></div>' + data.bought.map(function(r) { return buyRowHtml(r.x, r.i); }).join("");
  if (data.canceled.length) rowsHtml += '<div class="buy-group-hdr canceled-hdr"><span>Отменено</span><span class="exp-group-count">' + data.canceled.length + '</span></div>' + data.canceled.map(function(r) { return buyRowHtml(r.x, r.i); }).join("");
  if (!rowsHtml) rowsHtml = '<div class="buy-empty">Список пуст — добавьте пункт кнопкой «+»</div>';
  var d = buyCtx.draft;
  var advIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="16" x2="20" y2="16"/></svg>';
  var editIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  var selBtn = '<button type="button" class="icon-btn sel-clear" id="buyRowSelBtn" onclick="clearBuyRowSel()" title="Снять выделение" aria-label="Снять выделение">' + SW_ICONS.done + '<span class="q-cnt-badge" id="buyRowSelCnt"></span></button>';
  var delBtn = buyCtx.isNew ? "" : '<button type="button" class="close-round del-round" title="Удалить список" aria-label="Удалить список" onclick="deleteBuyListCard()">' + SW_ICONS.trash + '</button>';
  document.body.classList.add("form-open");
  m.classList.remove("list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-item-modal");
  m.classList.add("form-modal", "buy-modal");
  var bRemOn = !!d.Напоминание;
  var bDateVal = d.Дата ? toInD(d.Дата) : "";
  var bDtVal = bRemOn ? toInDT(d.Напоминание || d.Дата || fmtRuDT(getTZNow())) : ((bDateVal || toInD(getTZNow())) + "T09:00");
  var buyLinkIds = normalizeLinkIds(d.Дела), buySwitchBtn = "";
  for (var bli = 0; bli < buyLinkIds.length; bli++) {
    if (findTaskById(buyLinkIds[bli])) {
      buySwitchBtn = '<button type="button" class="close-round link-switch-btn" title="Открыть дело" aria-label="Открыть дело" onclick="openLinkedTaskById(\'' + esc(buyLinkIds[bli]) + '\',event)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19"/></svg></button>';
      break;
    }
  }
  m.innerHTML = '<div class="m-head"><h2 class="buy-title-edit" onclick="renameBuyListFromTitle()" title="Нажмите, чтобы изменить название">' + esc(d.Название || "Новый список") + '</h2><div class="m-head-acts">' +
      selBtn + delBtn + shareCardHtml() + buySwitchBtn +
      '<button type="button" class="close-round adv-toggle" title="Дополнительно" aria-label="Дополнительно" onclick="toggleAdvPanel()">' + advIco + '</button>' +
      '<button type="button" class="close-round" title="Закрыть" onclick="attemptCloseModal()">' + X_SVG + '</button></div></div>' +
    '<div class="form-card buy-card">' +
      '<div class="buy-add-panel" id="buyAddPanel">' +
        '<div class="buy-quick-wrap"><input type="text" class="fc buy-add-input" id="bi_quick" maxlength="2000" placeholder="Добавить пункт..." autocomplete="off" value="' + esc(keepQuick) + '" data-sugg-box="sugg_bi_quick" oninput="inlineSuggUpdate(this,\'product\')" onkeydown="if(event.key===\'Enter\'){event.preventDefault();quickAddBuyItem();}" /><div class="inline-sugg" id="sugg_bi_quick"></div></div>' +
        '<button type="button" class="buy-add-round edit" onclick="editBuyItemFromAddPanel()" title="Редактировать" aria-label="Редактировать">' + editIco + '</button>' +
        '<button type="button" class="buy-add-round add" onclick="quickAddBuyItem()" title="Добавить" aria-label="Добавить">' + PLUS_SVG + '</button>' +
      '</div>' +
      '<div class="buy-linked-line" id="buyLinkedLine">' + buyLinkedLineInnerHtml(d) + '</div>' +
      '<div class="buy-scroll ta-wrap" id="buyScrollWrap"><div class="buy-rows-list" id="buyRowsList">' + rowsHtml + '</div></div>' +
      '<div class="adv-panel" id="advPanel">' +
        '<div class="adv-head"><h3>Дополнительно</h3><button type="button" class="close-round" onclick="toggleAdvPanel(false)">' + X_SVG + '</button></div>' +
        '<div class="adv-body">' +
          '<div class="fg"><label>Название списка</label><input type="text" class="fc" id="b_name" maxlength="200" value="' + esc(d.Название || "") + '" oninput="buyDraftField(\'Название\',this.value)" /></div>' +
          '<div class="fg"><label>Дата списка</label>' +
            '<input type="date" class="fc" id="b_date" style="' + (bRemOn ? "display:none" : "") + '" value="' + bDateVal + '" onchange="buyDateFieldChange(false)" />' +
            '<input type="datetime-local" class="fc" id="b_date_dt" style="' + (bRemOn ? "" : "display:none") + '" value="' + bDtVal + '" onchange="buyDateFieldChange(true)" />' +
          '</div>' +
          '<div class="fg"><label>Состояние</label>' + buildSelect("b_status", ENUMS.СтатусыПокупок, d.Статус && d.Статус !== "Черновик" ? d.Статус : "В работе", "buyDraftField('Статус',value)") + '</div>' +
          '<div class="fg"><label class="chk-row rem-chk"><input type="checkbox" id="b_rem_on" ' + (bRemOn ? 'checked' : '') + ' onchange="toggleBuyRemField(this.checked)" /> 🔔 Уведомление в дату и время списка</label></div>' +
          '<div class="fg"><label>Связанные дела</label><div id="buyTasksField">' + buyTasksFieldHtml() + '</div></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveBuyList()">' + (buyCtx.isNew ? "Создать" : "Сохранить") + '</button></div>';
  stackRiseKey = "";
  bindBuyRows();
  maybeShowStackHint();
  var sc = document.getElementById("buyScrollWrap");
  if (sc) sc.scrollTop = keepScroll;
  if (animate) {
    document.querySelectorAll("#buyRowsList .buy-row-wrap[data-buid]").forEach(function(el) {
      var id = el.getAttribute("data-buid"), oldR = oldRects[id];
      if (!oldR) {
        el.classList.add("buy-row-enter");
        el.style.opacity = "0"; el.style.transform = "scale(0.97)";
        void el.offsetWidth;
        el.style.transition = "opacity 0.22s ease, transform 0.28s cubic-bezier(0.22,1,0.36,1)";
        el.style.opacity = "1"; el.style.transform = "";
        setTimeout(function() { el.classList.remove("buy-row-enter"); el.style.transition = ""; el.style.opacity = ""; el.style.transform = ""; }, 320);
        return;
      }
      var newR = el.getBoundingClientRect(), dy = oldR.top - newR.top, dx = oldR.left - newR.left;
      if (Math.abs(dy) > 1 || Math.abs(dx) > 1) {
        el.style.transition = "none";
        el.style.transform = "translate3d(" + dx + "px," + dy + "px,0)";
        el.style.willChange = "transform";
        void el.offsetWidth;
        el.style.transition = "transform 0.32s cubic-bezier(0.22,1,0.36,1)";
        el.style.transform = "";
        setTimeout(function() { el.style.transition = ""; el.style.willChange = ""; el.style.transform = ""; }, 360);
      }
    });
  }
  updateBuyRowSelUI();
  repaintBuyPendingRows();
  if (focusQuick || activeWasQuick) {
    try { document.getElementById("bi_quick").focus(); } catch (e) {}
  }
}
function buyDraftField(key, val) {
  if (!buyCtx.draft) return;
  buyCtx.draft[key] = val;
  cardDirty = true;
  if (key === "Название") {
    var h = document.querySelector("#mSheet .m-head h2");
    if (h) h.textContent = val || "Новый список";
  }
}
function toggleBuyRemField(on) {
  if (on) notifyPermissionRequest();
  if (!buyCtx.draft) return;
  var d = buyCtx.draft;
  var dEl = document.getElementById("b_date"), dtEl = document.getElementById("b_date_dt");
  if (on) {
    if (dtEl) {
      if (!dtEl.value) {
        var base = dEl && dEl.value ? (dEl.value + "T09:00") : toInDT(d.Дата || fmtRuDT(getTZNow()));
        dtEl.value = base;
      }
      dtEl.style.display = "";
      var val = dtEl.value ? fromInDT(dtEl.value) : "";
      if (val !== (d.Напоминание || "")) d.НапоминаниеОтправлено = false;
      d.Напоминание = val; if (val) d.Дата = val;
    }
    if (dEl) dEl.style.display = "none";
  } else {
    if (d.Напоминание) d.НапоминаниеОтправлено = false;
    d.Напоминание = "";
    if (dEl) {
      if (!dEl.value && d.Дата) dEl.value = toInD(d.Дата);
      dEl.style.display = "";
      if (dEl.value) d.Дата = fromInD(dEl.value);
    }
    if (dtEl) dtEl.style.display = "none";
  }
  cardDirty = true;
}
function buyDateFieldChange(isDT) {
  if (!buyCtx.draft) return;
  var d = buyCtx.draft;
  var cb = document.getElementById("b_rem_on"), remOn = !!(cb && cb.checked);
  var dEl = document.getElementById("b_date"), dtEl = document.getElementById("b_date_dt");
  if (isDT || remOn) {
    var val = dtEl && dtEl.value ? fromInDT(dtEl.value) : "";
    if (val !== (d.Напоминание || "")) d.НапоминаниеОтправлено = false;
    d.Дата = val; d.Напоминание = val;
    if (dEl && val) dEl.value = toInD(val);
    if (dtEl && val) dtEl.value = toInDT(val);
  } else {
    var val2 = dEl && dEl.value ? fromInD(dEl.value) : "";
    if (d.Напоминание) d.НапоминаниеОтправлено = false;
    d.Дата = val2; d.Напоминание = "";
    if (dtEl && val2) dtEl.value = toInDT(val2);
  }
  cardDirty = true;
}
function purchaseRemSetDraft(val) {
  if (!buyCtx.draft) return;
  buyCtx.draft.Напоминание = val || "";
  if (val) buyCtx.draft.Дата = val;
  if (!val) buyCtx.draft.НапоминаниеОтправлено = false;
  cardDirty = true;
}
function buyRemFieldChange(v) {
  if (!buyCtx.draft) return;
  var val = v ? fromInDT(v) : "";
  if (val !== (buyCtx.draft.Напоминание || "")) buyCtx.draft.НапоминаниеОтправлено = false;
  purchaseRemSetDraft(val);
}
function renameBuyListFromTitle() {
  if (!buyCtx.draft) return;
  var cur = buyCtx.draft.Название || "Новый список";
  openValuePrompt("Название списка", "Название", cur, "", function(name) {
    if (name === null || !buyCtx.draft) return;
    var v = String(name || "").trim() || "Новый список";
    buyCtx.draft.Название = v;
    var h = document.querySelector("#mSheet .m-head h2"); if (h) h.textContent = v;
    var bn = document.getElementById("b_name"); if (bn) bn.value = v;
    cardDirty = true;
    autoSaveBuyListDraft();
  });
}
function syncBuyDraftFields() {
  if (!buyCtx.draft) return;
  var d = buyCtx.draft;
  var nameEl = document.getElementById("b_name"); if (nameEl) d.Название = nameEl.value;
  var stEl = document.getElementById("b_status"); if (stEl && stEl.value) d.Статус = stEl.value;
  var remCb = document.getElementById("b_rem_on");
  var dEl = document.getElementById("b_date"), dtEl = document.getElementById("b_date_dt");
  if (remCb) {
    var remOn = !!remCb.checked;
    if (remOn) {
      var dtVal = dtEl && dtEl.value ? fromInDT(dtEl.value) : "";
      if (dtVal !== (d.Напоминание || "")) d.НапоминаниеОтправлено = false;
      d.Напоминание = dtVal;
      if (dtVal) d.Дата = dtVal;
    } else {
      if (d.Напоминание) d.НапоминаниеОтправлено = false;
      d.Напоминание = "";
      if (dEl && dEl.value) d.Дата = fromInD(dEl.value);
    }
  } else {
    var dateEl = document.getElementById("b_date"); if (dateEl) d.Дата = dateEl.value ? fromInD(dateEl.value) : "";
  }
}
function normalizeBuyDraft(d) {
  if (!d) return;
  if (!d.Идентификатор) d.Идентификатор = genUUID();
  d.Название = String(d.Название || "").trim() || "Новый список";
  if (!d.Статус || d.Статус === "Черновик" || ENUMS.СтатусыПокупок.indexOf(d.Статус) === -1) d.Статус = "В работе";
  if (d.Напоминание) d.Дата = d.Напоминание;
  d.Дела = normalizeLinkIds(d.Дела);
  if (!Array.isArray(d.Товары)) d.Товары = [];
  d.Товары.forEach(function(x) {
    if (!x.Идентификатор) x.Идентификатор = genUUID();
    if (x.Единица === "__new__") x.Единица = "";
    if (x.Место === "__new__") x.Место = "";
    if (x.Отменено) x.Куплено = false;
    else if (x.Куплено) x.Отменено = false;
  });
}
function autoSaveBuyListDraft() {
  if (!buyCtx.draft) return;
  syncBuyDraftFields();
  var d = buyCtx.draft;
  normalizeBuyDraft(d);
  if (!Array.isArray(appData.Buy)) appData.Buy = [];
  var arr = appData.Buy, gi = -1;
  for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].Идентификатор === d.Идентификатор) { gi = i; break; }
  var snap = JSON.parse(JSON.stringify(d));
  if (gi >= 0) arr[gi] = snap;
  else if (buyCtx.isNew && buyCtx.idx >= 0 && buyCtx.idx < arr.length) { arr[buyCtx.idx] = snap; gi = buyCtx.idx; }
  else { arr.unshift(snap); gi = 0; }
  if (buyCtx.isNew || buyCtx.idx < 0) { buyCtx.idx = gi >= 0 ? gi : 0; buyCtx.isNew = false; modalCtx.isNew = false; }
  saveSt();
  queueSheetUpsert("Buy", snap);
  cardDirty = false;
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  if (typeof checkDueReminders === "function") checkDueReminders();
}
function quickAddBuyItem() {
  if (!buyCtx.draft) return;
  var inp = document.getElementById("bi_quick");
  var name = inp ? String(inp.value || "").trim().slice(0, 2000) : "";
  if (!name) { if (inp) inp.focus(); return; }
  var item = { Идентификатор: genUUID(), Товар: name, Количество: 1, Единица: "", Место: "", Куплено: false, Отменено: false };
  if (!Array.isArray(buyCtx.draft.Товары)) buyCtx.draft.Товары = [];
  buyCtx.draft.Товары.push(item);
  cardDirty = true;
  if (inp) inp.value = "";
  renderBuyListModal(true, true);
}
function editBuyItemFromAddPanel() {
  if (!buyCtx.draft) return;
  var inp = document.getElementById("bi_quick");
  var name = inp ? String(inp.value || "").trim().slice(0, 2000) : "";
  if (inp) inp.value = "";
  openBuyItemModal(-1, true, null, name);
}
function openBuyItemModal(idx, isNew, ev, prefillName) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!buyCtx.draft) return;
  var items = Array.isArray(buyCtx.draft.Товары) ? buyCtx.draft.Товары : [];
  var targetId = "";
  if (!isNew) {
    var cur = items[idx]; if (!cur) return;
    targetId = cur.Идентификатор;
  }
  commitAllBuyPending(false);
  items = Array.isArray(buyCtx.draft.Товары) ? buyCtx.draft.Товары : [];
  buyCtx.mode = "item";
  var base, foundIdx = -1;
  if (isNew) base = { Идентификатор: genUUID(), Товар: String(prefillName || "").trim().slice(0, 2000), Количество: 1, Единица: "", Место: "", Куплено: false, Отменено: false };
  else {
    for (var i = 0; i < items.length; i++) if (items[i].Идентификатор === targetId) { foundIdx = i; break; }
    if (foundIdx < 0) return;
    base = JSON.parse(JSON.stringify(items[foundIdx]));
    if (!base.Идентификатор) base.Идентификатор = genUUID();
    if (base.Место === "__new__") base.Место = "";
    if (base.Единица === "__new__") base.Единица = "";
  }
  buyCtx.itemIdx = isNew ? -1 : foundIdx;
  buyCtx.itemNew = !!isNew;
  buyCtx.itemDraft = base;
  renderBuyItemModal();
}
function autoGrowBuyItem(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = Math.max(92, Math.min(190, el.scrollHeight + 2)) + "px";
}
function renderBuyItemModal() {
  var d = buyCtx.itemDraft; if (!d) return;
  var m = document.getElementById("mSheet"); if (!m) return;
  document.body.classList.add("form-open");
  m.classList.remove("list-modal", "exp-doc-modal", "exp-row-modal", "buy-modal", "exp-stats-modal");
  m.classList.add("form-modal", "buy-item-modal");
  var unitList = buyUnitOptions(d.Единица || "");
  m.innerHTML = '<div class="m-head"><h2>' + (buyCtx.itemNew ? "Новый пункт" : "Пункт") + '</h2><div class="m-head-acts"><button type="button" class="close-round" title="Назад" onclick="returnToBuyList()">' + X_SVG + '</button></div></div>' +
    '<div class="form-card"><div class="adv-body buy-item-form">' +
      '<div class="fg"><label>Пункт списка</label><div class="sugg-wrap"><textarea class="fc buy-item-name" id="bi_name" maxlength="2000" rows="3" placeholder="Например: паспорт, зарядное устройство..." data-sugg-box="sugg_bi_name" autocomplete="off" oninput="buyItemField(\'Товар\',this.value);autoGrowBuyItem(this);inlineSuggUpdate(this,\'product\')">' + esc(d.Товар || "") + '</textarea><div class="inline-sugg" id="sugg_bi_name"></div></div></div>' +
      '<div class="row2"><div class="fg"><label>Количество</label><input type="text" inputmode="decimal" class="fc" id="bi_qty" value="' + esc(String(d.Количество || 1)) + '" oninput="buyItemField(\'Количество\',this.value)" /></div><div class="fg"><label>Единица</label>' + buildSelect("bi_unit", unitList, d.Единица || "", "onBuyUnitSelect(value)", "", "buyUnits") + '</div></div>' +
      '<div class="fg"><label>Группа</label>' + buildSelect("bi_place", buyPlaceOptions(d.Место || ""), d.Место || "", "buyItemPlaceChange(value)", "", "buyPlaces") + '</div>' +
    '</div></div>' +
    '<div class="m-foot"><button type="button" class="btn btn-pri" onclick="saveBuyItem()">' + (buyCtx.itemNew ? "Создать" : "Сохранить") + '</button></div>';
  openModalSheet();
  setTimeout(function() { autoGrowBuyItem(document.getElementById("bi_name")); }, 0);
}
function buyItemField(key, val) {
  if (!buyCtx.itemDraft) return;
  if (key === "Количество") buyCtx.itemDraft[key] = Number(String(val).replace(",", ".")) || 0;
  else buyCtx.itemDraft[key] = val;
  cardDirty = true;
}
function onBuyUnitSelect(value) {
  if (!buyCtx.itemDraft) return;
  if (value === "__new__") {
    var inp = document.getElementById("bi_unit");
    var prev = inp ? (inp.getAttribute("data-prev") || "") : (buyCtx.itemDraft.Единица || "");
    if (prev === "__new__") prev = "";
    openValuePrompt("Новая единица измерения", "Название единицы", "", "Например: литр, упаковка", function(name) {
      if (!buyCtx.itemDraft) return;
      if (name && name !== "__new__") { addDictValue("buyUnits", name); buyCtx.itemDraft.Единица = name; }
      else buyCtx.itemDraft.Единица = prev || "";
      cardDirty = true;
      renderBuyItemModal();
    });
    return;
  }
  buyCtx.itemDraft.Единица = value || "";
  cardDirty = true;
}
function buyItemPlaceChange(value) {
  if (!buyCtx.itemDraft) return;
  if (value === "__new__") {
    var inp = document.getElementById("bi_place");
    var prev = inp ? (inp.getAttribute("data-prev") || "") : (buyCtx.itemDraft.Место || "");
    if (prev === "__new__") prev = "";
    openValuePrompt("Новая группа", "Название группы", "", "Например: Документы, Аптека", function(name) {
      if (!buyCtx.itemDraft) return;
      if (name && name !== "__new__") { addDictValue("buyPlaces", name); buyCtx.itemDraft.Место = name; }
      else buyCtx.itemDraft.Место = prev;
      cardDirty = true;
      renderBuyItemModal();
    });
    return;
  }
  buyCtx.itemDraft.Место = value === "__new__" ? "" : (value || "");
  cardDirty = true;
}
function returnToBuyList() {
  buyCtx.mode = "list"; buyCtx.itemDraft = null; buyCtx.itemIdx = -1; buyCtx.itemNew = false;
  renderBuyListModal(false);
}
function saveBuyItem() {
  var d = buyCtx.itemDraft; if (!d || !buyCtx.draft) return;
  d.Товар = String(d.Товар || "").replace(/\r\n/g, "\n").trim().slice(0, 2000) || "Без названия";
  d.Количество = Number(d.Количество) > 0 ? Number(d.Количество) : 1;
  d.Единица = d.Единица === "__new__" ? "" : (d.Единица || "");
  d.Место = String(d.Место || "").trim().slice(0, 120);
  if (d.Место === "__new__") d.Место = "";
  if (d.Куплено) d.Отменено = false;
  if (d.Отменено) d.Куплено = false;
  if (!Array.isArray(buyCtx.draft.Товары)) buyCtx.draft.Товары = [];
  if (buyCtx.itemNew) { d.Идентификатор = d.Идентификатор || genUUID(); buyCtx.draft.Товары.push(d); }
  else buyCtx.draft.Товары[buyCtx.itemIdx] = d;
  cardDirty = true;
  returnToBuyList();
}
function buyTargetsFor(idx, noStack) {
  var items = (buyCtx.draft && buyCtx.draft.Товары) || [];
  if (buyRowSel.size) {
    var ids = [];
    buyRowSel.forEach(function(id) {
      for (var i = 0; i < items.length; i++) if (items[i].Идентификатор === id) { ids.push(id); break; }
    });
    if (ids.length) return ids;
  }
  if (!noStack) {
    var w = document.querySelector('#buyRowsList .buy-row-wrap[data-brow="' + idx + '"]');
    var st = w && w.closest ? w.closest(".card-stack.collapsed") : null;
    if (st && w.classList.contains("stack-top")) {
      var sids = [];
      st.querySelectorAll(".buy-row-wrap[data-buid]").forEach(function(x) { var id = x.getAttribute("data-buid"); if (id) sids.push(id); });
      if (sids.length > 1) return sids;
    }
  }
  var it = items[idx];
  return it && it.Идентификатор ? [it.Идентификатор] : [];
}
function buyFindItem(id) {
  var items = (buyCtx.draft && buyCtx.draft.Товары) || [];
  for (var i = 0; i < items.length; i++) if (items[i].Идентификатор === id) return items[i];
  return null;
}
function buyFindWrap(id) {
  var wraps = document.querySelectorAll("#buyRowsList .buy-row-wrap[data-buid]");
  for (var i = 0; i < wraps.length; i++) if (wraps[i].getAttribute("data-buid") === id) return wraps[i];
  return null;
}
function applyBuyPendingType(item, type) {
  if (!item) return;
  if (type === "bought") { item.Куплено = true; item.Отменено = false; }
  else if (type === "cancel") { item.Отменено = true; item.Куплено = false; }
  else if (type === "unbought" || type === "restore") { item.Куплено = false; item.Отменено = false; }
}
function buyPendingLabel(type) {
  if (type === "delete") return { text: "Удалено", cls: "err" };
  if (type === "bought") return { text: "Выполнено", cls: "ok" };
  if (type === "cancel") return { text: "Отменено", cls: "warn" };
  if (type === "restore") return { text: "Возвращено", cls: "warn" };
  return { text: "Не выполнено", cls: "warn" };
}
function clearBuyPendingTimers() {
  Object.keys(buyPending || {}).forEach(function(id) {
    var rec = buyPending[id];
    if (rec) { clearTimeout(rec.timer); clearInterval(rec.tick); }
  });
  buyPending = {};
}
function commitAllBuyPending(render) {
  var ids = Object.keys(buyPending || {});
  if (!ids.length) return false;
  ids.forEach(function(id) {
    var rec = buyPending[id]; if (!rec) return;
    clearTimeout(rec.timer); clearInterval(rec.tick);
    delete buyPending[id];
    if (rec.type === "delete") {
      if (buyCtx.draft && Array.isArray(buyCtx.draft.Товары)) buyCtx.draft.Товары = buyCtx.draft.Товары.filter(function(x) { return x.Идентификатор !== id; });
    } else {
      applyBuyPendingType(buyFindItem(id), rec.type);
    }
  });
  cardDirty = true;
  if (render) renderBuyListModal(true);
  return true;
}
function paintBuyPendingRow(rec, fresh) {
  var wrap = buyFindWrap(rec.id); if (!wrap) return;
  var row = wrap.querySelector(".buy-row"); if (!row) return;
  if (!rec.savedHtml || !fresh) { rec.savedHtml = row.innerHTML; rec.savedCls = row.className; }
  wrap.classList.add("buy-pending-wrap");
  wrap.classList.remove("sw-open-l", "sw-open-r", "sw-closing");
  row.style.transform = ""; row.style.transition = "";
  row.className = "buy-row buy-result";
  var lbl = buyPendingLabel(rec.type);
  var elapsed = fresh ? 0 : Math.max(0, Date.now() - rec.startedAt);
  var num = Math.max(0, Math.ceil((3000 - elapsed) / 1000));
  row.innerHTML = '<div class="sw-result-txt ' + lbl.cls + '">' + esc(lbl.text) + '</div>' +
    '<button type="button" class="sw-undo" onclick="undoBuyPending(\'' + esc(rec.id) + '\',event)" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()" title="Отменить действие" aria-label="Отменить действие в течение 3 секунд">' +
    '<svg class="sw-undo-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="sw-undo-track" cx="20" cy="20" r="17"/><circle class="sw-undo-prog" cx="20" cy="20" r="17"/></svg><span class="sw-undo-num">' + num + '</span></button>';
  if (!fresh) {
    var prog = row.querySelector(".sw-undo-prog");
    if (prog) prog.style.animationDelay = "-" + Math.min(3000, elapsed) + "ms";
  }
}
function repaintBuyPendingRows() {
  Object.keys(buyPending || {}).forEach(function(id) { paintBuyPendingRow(buyPending[id], false); });
}
function startBuyPending(type, targetIds, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!buyCtx.draft || !targetIds || !targetIds.length) return;
  buyRowSel.clear(); updateBuyRowSelUI();
  targetIds.forEach(function(id) {
    if (buyPending[id]) return;
    var item = buyFindItem(id); if (!item) return;
    if (type === "restore" && !item.Отменено) return;
    var rec = { id: id, type: type, startedAt: Date.now(), timer: null, tick: null, savedHtml: "", savedCls: "" };
    buyPending[id] = rec;
    cardDirty = true;
    paintBuyPendingRow(rec, true);
    rec.tick = setInterval(function() {
      if (!buyPending[id]) return;
      var wrap = buyFindWrap(id); if (!wrap) return;
      var num = wrap.querySelector(".sw-undo-num");
      if (num) num.textContent = String(Math.max(0, Math.ceil((3000 - (Date.now() - rec.startedAt)) / 1000)));
    }, 200);
    rec.timer = setTimeout(function() { commitBuyPending(id); }, 3000);
  });
}
function commitBuyPending(id) {
  var rec = buyPending[id]; if (!rec) return;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  delete buyPending[id];
  var bw = buyFindWrap(id);
  var bst = bw && bw.closest ? bw.closest(".card-stack") : null;
  if (bst) stackRiseKey = bst.getAttribute("data-stack-key") || "";
  if (rec.type === "delete") {
    if (buyCtx.draft && Array.isArray(buyCtx.draft.Товары)) buyCtx.draft.Товары = buyCtx.draft.Товары.filter(function(x) { return x.Идентификатор !== id; });
    cardDirty = true;
    renderBuyListModal(true);
    return;
  }
  applyBuyPendingType(buyFindItem(id), rec.type);
  cardDirty = true;
  autoSaveBuyListDraft();
  renderBuyListModal(true);
}
function undoBuyPending(id, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var rec = buyPending[id]; if (!rec) return;
  clearTimeout(rec.timer); clearInterval(rec.tick);
  delete buyPending[id];
  var wrap = buyFindWrap(id);
  if (wrap && rec.savedHtml) {
    wrap.classList.remove("buy-pending-wrap");
    var row = wrap.querySelector(".buy-row");
    if (row) { row.style.transform = ""; row.style.transition = ""; row.className = rec.savedCls || "buy-row"; row.innerHTML = rec.savedHtml; }
  }
  updateBuyRowSelUI();
  suppressClickUntil = Date.now() + 250;
}
function toggleBuyItem(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var items = (buyCtx.draft && buyCtx.draft.Товары) || [], it = items[idx]; if (!it) return;
  if (buyPending[it.Идентификатор]) return;
  var targets = buyTargetsFor(idx, true);
  var type = it.Отменено ? "restore" : it.Куплено ? "unbought" : "bought";
  startBuyPending(type, targets, ev);
}
function buyBoughtItem(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var items = (buyCtx.draft && buyCtx.draft.Товары) || [], it = items[idx]; if (!it) return;
  if (buyPending[it.Идентификатор]) return;
  var targets = buyTargetsFor(idx);
  startBuyPending(it.Куплено ? "unbought" : "bought", targets, ev);
}
function cancelBuyItem(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var items = (buyCtx.draft && buyCtx.draft.Товары) || [], it = items[idx]; if (!it) return;
  if (buyPending[it.Идентификатор]) return;
  var targets = buyTargetsFor(idx);
  startBuyPending(it.Отменено ? "restore" : "cancel", targets, ev);
}
function copyBuyItem(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!buyCtx.draft) return;
  var items = buyCtx.draft.Товары || [];
  var targets = buyTargetsFor(idx), copies = [];
  targets.forEach(function(id) {
    var src = buyFindItem(id); if (!src) return;
    var cp = JSON.parse(JSON.stringify(src));
    cp.Идентификатор = genUUID(); cp.Куплено = false; cp.Отменено = false;
    copies.push(cp);
  });
  if (!copies.length) return;
  copies.forEach(function(cp) { items.push(cp); });
  buyRowSel.clear();
  cardDirty = true;
  renderBuyListModal(true);
  showToast(copies.length > 1 ? "Скопировано (" + copies.length + ")" : "Скопировано");
}
function deleteBuyItem(idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (!buyCtx.draft) return;
  var targets = buyTargetsFor(idx);
  for (var i = 0; i < targets.length; i++) if (buyPending[targets[i]]) return;
  startBuyPending("delete", targets, ev);
}
function saveBuyList() {
  if (!buyCtx.draft) return;
  commitAllBuyPending(false);
  syncBuyDraftFields();
  autoSaveBuyListDraft();
  try { if (buyCtx.draft) syncLinkedFromList(buyCtx.draft); } catch (e0) {}
  clearBuyPendingTimers();
  buyCtx.draft = null; buyCtx.mode = null; buyCtx.isNew = false;
  buyRowSel.clear();
  cardDirty = false;
  closeModal(true);
  saveUiTransition();
  showToast("Сохранено");
}
function discardBuyList() {
  clearBuyPendingTimers();
  buyRowSel.clear();
  if (buyCtx.isNew && buyCtx.idx >= 0 && buyCtx.idx < appData.Buy.length) appData.Buy.splice(buyCtx.idx, 1);
  buyCtx.draft = null; buyCtx.mode = null; buyCtx.itemDraft = null; buyCtx.isNew = false;
  cardDirty = false;
  saveSt();
  closeModal(true);
  saveUiTransition();
}
function attemptCloseBuy() {
  if (buyCtx.mode === "item") { returnToBuyList(); return; }
  if (cardDirty) { askSaveChanges(); return; }
  discardBuyList();
}
function deleteBuyListCard() {
  if (!buyCtx.draft || buyCtx.isNew) return;
  var ov = document.getElementById("askOv"), sh = document.getElementById("askSheet");
  if (!ov || !sh) return;
  sh.innerHTML = '<div class="m-head"><h2>Удалить список?</h2></div>' +
    '<p class="ask-txt">Список и все пункты будут сохранены в листе Deleted.</p>' +
    '<div class="ask-btns"><button type="button" class="btn btn-del" onclick="resolveDeleteBuyList()">Удалить</button>' +
    '<button type="button" class="btn btn-sec" onclick="closeAsk()">Отмена</button></div>';
  ov.classList.remove("show"); void ov.offsetWidth; ov.classList.add("show");
}
function resolveDeleteBuyList() {
  closeAsk();
  performDeleteBuyList();
}
function performDeleteBuyList() {
  if (!buyCtx.draft || buyCtx.isNew) return;
  commitAllBuyPending(false);
  var d = buyCtx.draft;
  syncBuyDraftFields();
  normalizeBuyDraft(d);
  var snap = JSON.parse(JSON.stringify(d));
  var arr = appData.Buy || [];
  for (var i = arr.length - 1; i >= 0; i--) if (arr[i] && arr[i].Идентификатор === snap.Идентификатор) arr.splice(i, 1);
  saveSt();
  queueSheetDelete("Buy", snap);
  clearBuyPendingTimers();
  buyRowSel.clear();
  buyCtx.draft = null; buyCtx.mode = null; buyCtx.itemDraft = null; buyCtx.isNew = false; buyCtx.addPanelOpen = false;
  cardDirty = false;
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  closeModal(true);
  animateListChange(function() { if (currentTab === "Buy") renderCurrentTab(); });
  showToast("Удалено");
}
function clearBuyRowSel() {
  buyRowSel.clear();
  updateBuyRowSelUI();
}
function updateBuyRowSelUI() {
  var btn = document.getElementById("buyRowSelBtn"), cnt = document.getElementById("buyRowSelCnt");
  if (buyCtx.draft && Array.isArray(buyCtx.draft.Товары)) {
    var valid = {};
    buyCtx.draft.Товары.forEach(function(x) { valid[x.Идентификатор] = 1; });
    Array.from(buyRowSel).forEach(function(id) { if (!valid[id]) buyRowSel.delete(id); });
  }
  var n = buyRowSel.size;
  if (btn) btn.classList.toggle("show", n > 0);
  if (cnt) cnt.textContent = n > 0 ? String(n) : "";
  document.querySelectorAll("#buyRowsList .buy-row-wrap").forEach(function(w) {
    var id = w.getAttribute("data-buid"), row = w.querySelector(".buy-row");
    if (row) row.classList.toggle("selected", buyRowSel.has(id));
  });
}
function toggleBuyRowSelectionForWrap(wrap, uid) {
  var stackEl = wrap && wrap.closest ? wrap.closest(".card-stack") : null;
  if (!stackEl || stackEl.classList.contains("expanded")) {
    if (buyRowSel.has(uid)) buyRowSel.delete(uid); else if (uid) buyRowSel.add(uid);
    updateBuyRowSelUI(); return;
  }
  var ids = [];
  stackEl.querySelectorAll(".buy-row-wrap[data-buid]").forEach(function(x) { var id = x.getAttribute("data-buid"); if (id) ids.push(id); });
  if (!ids.length && uid) ids.push(uid);
  var allSel = ids.length && ids.every(function(id) { return buyRowSel.has(id); });
  ids.forEach(function(id) { if (allSel) buyRowSel.delete(id); else buyRowSel.add(id); });
  updateBuyRowSelUI();
}
function initBuyRowSwipes(except) {
  document.querySelectorAll(".buy-row-wrap.sw-open-l, .buy-row-wrap.sw-open-r").forEach(function(w) { if (w !== except && w._resetBuyRow) w._resetBuyRow(); });
}
function bindBuyRows() {
  var BUY_OPEN_SHIFT = 112;
  document.querySelectorAll("#buyRowsList .buy-row-wrap").forEach(function(wrap) {
    var row = wrap.querySelector(".buy-row"), idx = Number(wrap.dataset.brow);
    if (!row) return;
    if (row.classList.contains("buy-result")) return;
    var stackEl = wrap.closest(".card-stack"), isStackTopWrap = wrap.classList.contains("stack-top"), groupStack = null;
    function setBuyStackDx(d) { if (isStackTopWrap && stackEl && stackEl.classList.contains("collapsed")) stackEl.style.setProperty("--stack-dx", d + "px"); }
    var uid = wrap.getAttribute("data-buid") || "";
    var cancelBtn = wrap.querySelector(".buy-row-btn.cancel"), delBtn = wrap.querySelector(".buy-row-btn.del");
    var copyBtn = wrap.querySelector(".buy-row-btn.copy"), boughtBtn = wrap.querySelector(".buy-row-btn.bought");
    var allBtns = [cancelBtn, delBtn, copyBtn, boughtBtn];
    var base = 0, sx = 0, sy = 0, dragging = false, moved = false, dx = 0, side = 0, hotSide = 0, skipTap = false;
    var lpTimer = null, pressTimer = null, lpFired = false, lastY = 0, paintState = false;
    var buyPaintOrig = null, buyPaintAnchor = null, buyCurX = 0, buyCurY = 0;
    function clearHot() {
      hotSide = 0;
      allBtns.forEach(function(b) { if (b) { b.classList.remove("hot"); b.style.removeProperty("--hot-w"); } });
    }
    function applyHot(next) {
      var abs = Math.abs(next);
      if (abs > BUY_OPEN_SHIFT + 0.5) {
        var hs = next < 0 ? -1 : 1;
        var hb = hs < 0 ? boughtBtn : cancelBtn;
        if (hotSide !== hs) { clearHot(); hotSide = hs; if (hb) hb.classList.add("hot"); }
        if (hb) {
          var avail = Math.max(54, abs - 8 - 52);
          hb.style.setProperty("--hot-w", Math.min(avail, wrap.offsetWidth - 64) + "px");
        }
      } else clearHot();
    }
    function setOffset(off) { base = off; row.style.transform = off ? "translateX(" + off + "px)" : ""; setBuyStackDx(off); wrap.classList.toggle("sw-open-r", off > 8); wrap.classList.toggle("sw-open-l", off < -8); }
    wrap._resetBuyRow = function() { clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); clearHot(); mdStopSelectionAutoScroll(); if (stackEl && isStackTopWrap) stackEl.classList.remove("stack-swiping"); if (base !== 0) { row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)"; setOffset(0); } else setBuyStackDx(0); };
    function paintRange(x, y) {
      buyCurX = x; buyCurY = y;
      if (!buyPaintAnchor) return;
      var pad = 24;
      var left = Math.min(buyPaintAnchor.left, x - pad), right = Math.max(buyPaintAnchor.right, x + pad);
      var top = Math.min(buyPaintAnchor.top, y - pad), bottom = Math.max(buyPaintAnchor.bottom, y + pad);
      var groups = {}, gOrder = [];
      document.querySelectorAll("#buyRowsList .buy-row-wrap").forEach(function(w) {
        if (w.classList.contains("buy-pending-wrap")) return;
        var wid = w.getAttribute("data-buid"); if (!wid) return;
        var st = w.closest(".card-stack");
        var collapsedGroup = st && st.classList.contains("collapsed");
        var gk = collapsedGroup ? (st.getAttribute("data-stack-key") || ("st_" + wid)) : ("i_" + wid);
        if (!groups[gk]) { groups[gk] = []; gOrder.push(gk); }
        var r = w.getBoundingClientRect();
        var inter = !(r.bottom < top || r.top > bottom || r.right < left || r.left > right);
        groups[gk].push({ id: wid, inter: inter });
      });
      var changed = false;
      gOrder.forEach(function(gk) {
        var arr = groups[gk], any = arr.some(function(o) { return o.inter; });
        arr.forEach(function(o) {
          var desire = any ? paintState : !!(buyPaintOrig && buyPaintOrig.has(o.id));
          var has = buyRowSel.has(o.id);
          if (desire && !has) { buyRowSel.add(o.id); changed = true; }
          else if (!desire && has) { buyRowSel.delete(o.id); changed = true; }
        });
      });
      if (changed) updateBuyRowSelUI();
    }
    row.addEventListener("pointerdown", function(e) {
      if (e.target.closest(".buy-row-btn") || e.target.closest(".buy-check")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (stackEl && isStackTopWrap && stackEl.classList.contains("expanded")) {
        var rExp2 = row.getBoundingClientRect();
        if (e.clientX >= rExp2.right - 46 && e.clientY >= rExp2.top && e.clientY <= rExp2.bottom) {
          e.preventDefault(); e.stopPropagation();
          setStackExpanded(stackEl.getAttribute("data-stack-key") || "", false);
          suppressClickUntil = Date.now() + 250;
          if (navigator.vibrate) navigator.vibrate(6);
          return;
        }
      }
      initBuyRowSwipes(wrap); clearHot();
      sx = e.clientX; sy = e.clientY; lastY = e.clientY; dx = base; dragging = false; moved = false; skipTap = false; lpFired = false;
      buyCurX = e.clientX; buyCurY = e.clientY; mdStopSelectionAutoScroll();
      groupStack = (stackEl && isStackTopWrap && stackEl.classList.contains("collapsed")) ? stackEl : null;
      side = base > 0 ? 1 : (base < 0 ? -1 : 0);
      clearTimeout(lpTimer); clearTimeout(pressTimer);
      if (base === 0) {
        if (buyRowSel.size === 0) pressTimer = setTimeout(function() { if (!dragging && !lpFired && base === 0 && buyRowSel.size === 0) row.classList.add("sel-pressing"); }, 220);
        lpTimer = setTimeout(function() {
          if (dragging || base !== 0) return;
          clearTimeout(pressTimer); row.classList.remove("sel-pressing");
          lpFired = true; lastY = sy;
          if (navigator.vibrate) navigator.vibrate(25);
          var selIds = [];
          if (stackEl && !stackEl.classList.contains("expanded")) stackEl.querySelectorAll(".buy-row-wrap[data-buid]").forEach(function(x) { var id = x.getAttribute("data-buid"); if (id) selIds.push(id); });
          if (!selIds.length && uid) selIds.push(uid);
          buyPaintOrig = new Set(buyRowSel);
          var __br = row.getBoundingClientRect();
          buyPaintAnchor = { left: __br.left, right: __br.right, top: __br.top, bottom: __br.bottom };
          paintState = !selIds.every(function(id) { return buyRowSel.has(id); });
          selIds.forEach(function(id) { if (paintState) buyRowSel.add(id); else buyRowSel.delete(id); });
          updateBuyRowSelUI();
          mdStartSelectionAutoScroll(wrap, function() { return { x: buyCurX, y: buyCurY }; }, function() { paintRange(buyCurX, buyCurY); }, function(dy) { if (buyPaintAnchor) { buyPaintAnchor.top -= dy; buyPaintAnchor.bottom -= dy; } });
          if (row.setPointerCapture) { try { row.setPointerCapture(e.pointerId); } catch (err) {} }
          if (window.getSelection) { try { window.getSelection().removeAllRanges(); } catch (err) {} }
        }, 480);
      }
    });
    row.addEventListener("pointermove", function(e) {
      if (sx === 0 && sy === 0) return;
      if (lpFired) {
        if (e.cancelable) e.preventDefault();
        paintRange(e.clientX, e.clientY);
        lastY = e.clientY;
        return;
      }
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!dragging && (Math.abs(mx) > 8 || Math.abs(my) > 8)) { moved = true; clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); }
      if (!dragging && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.15) {
        dragging = true; clearTimeout(lpTimer); clearTimeout(pressTimer); row.style.transition = "none";
        window.__mdTouchAxis = "h";
        if (groupStack) groupStack.classList.add("stack-swiping");
        if (side === 0) side = mx > 0 ? 1 : -1;
        if (row.setPointerCapture) { try { row.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (dragging) {
        if (e.cancelable) e.preventDefault();
        var next = base + mx;
        if (side === 1 && next < 0) next = 0;
        if (side === -1 && next > 0) next = 0;
        var maxDrag = Math.max(BUY_OPEN_SHIFT, wrap.offsetWidth - 12);
        dx = Math.max(-maxDrag, Math.min(maxDrag, next));
        row.style.transform = "translateX(" + dx + "px)";
        if (groupStack) groupStack.style.setProperty("--stack-dx", dx + "px");
        wrap.classList.toggle("sw-open-r", dx > 8); wrap.classList.toggle("sw-open-l", dx < -8);
        applyHot(dx);
      }
    });
    function finishRow(e) {
      if (sx === 0 && sy === 0) return;
      clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing");
      mdStopSelectionAutoScroll();
      if (window.__stackTouchUntil && Date.now() < window.__stackTouchUntil) {
        sx = 0; sy = 0; dragging = false; moved = false; lpFired = false; clearHot();
        row.style.transition = ""; row.style.transform = ""; return;
      }
      if (lpFired) { lpFired = false; sx = 0; sy = 0; dragging = false; moved = false; clearHot(); return; }
      var wasDrag = dragging, hs = hotSide, startBase = base;
      dragging = false; clearHot();
      if (groupStack) groupStack.classList.remove("stack-swiping");
      row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)";
      if (wasDrag) {
        skipTap = true;
        if (hs) {
          setOffset(0);
          if (hs < 0) buyBoughtItem(idx); else cancelBuyItem(idx);
        } else if (startBase !== 0) {
          setOffset(Math.abs(dx) < Math.abs(startBase) * 0.55 ? 0 : startBase);
        } else if (dx <= -42) setOffset(-BUY_OPEN_SHIFT);
        else if (dx >= 42) setOffset(BUY_OPEN_SHIFT);
        else setOffset(0);
      } else if (!moved && base === 0 && !skipTap) {
        if (buyRowSel.size > 0) {
          toggleBuyRowSelectionForWrap(wrap, uid);
        } else if (stackEl && isStackTopWrap && stackEl.classList.contains("collapsed")) {
          setStackExpanded(stackEl.getAttribute("data-stack-key") || "", true);
        } else openBuyItemModal(idx, false);
      } else if (startBase !== 0) {
        setOffset(0);
      }
      groupStack = null;
      sx = 0; sy = 0; moved = false;
    }
    row.addEventListener("pointerup", finishRow);
    row.addEventListener("pointercancel", function() {
      if (sx === 0 && sy === 0) return;
      clearTimeout(lpTimer); clearTimeout(pressTimer); row.classList.remove("sel-pressing"); clearHot(); sx = 0; sy = 0; dragging = false; moved = false; lpFired = false;
      mdStopSelectionAutoScroll();
      if (groupStack) groupStack.classList.remove("stack-swiping");
      if (base !== 0) { row.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)"; setOffset(0); } else setBuyStackDx(0);
      groupStack = null;
    });
    wrap.addEventListener("click", function(e) {
      if (e.target !== wrap) return;
      if (Date.now() < suppressClickUntil) return;
      var st = wrap.closest(".card-stack"); if (!st || !isStackTopWrap) return;
      e.preventDefault(); e.stopPropagation();
      setStackExpanded(st.getAttribute("data-stack-key") || "", !st.classList.contains("expanded"));
    });
    row.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    row.addEventListener("selectstart", function(e) { e.preventDefault(); });
    [row.querySelector(".buy-check")].forEach(function(el) {
      if (!el) return;
      el.addEventListener("pointerdown", function(e) { e.stopPropagation(); });
      el.addEventListener("pointerup", function(e) { e.stopPropagation(); });
    });
  });
  document.querySelectorAll("#buyRowsList .card-stack").forEach(function(st) {
    if (st._stkTapBound) return; st._stkTapBound = true;
    st.addEventListener("click", function(e) {
      if (e.target !== st && !e.target.classList.contains("stack-body")) return;
      if (Date.now() < suppressClickUntil) return;
      if (!st.classList.contains("collapsed")) return;
      e.preventDefault(); e.stopPropagation();
      setStackExpanded(st.getAttribute("data-stack-key") || "", true);
    });
  });
}

/* ---------- Сводная статистика расходов ---------- */
var EXP_STATS_VER = "20261220f";
function expStatsMonthRange() {
  var now = getTZNow(), y = now.getFullYear(), m = now.getMonth();
  var last = new Date(y, m + 1, 0).getDate();
  return { from: y + "-" + pad2(m + 1) + "-01", to: y + "-" + pad2(m + 1) + "-" + pad2(last) };
}
function expStatsDefaultCfg() {
  var r = expStatsMonthRange();
  return { from: r.from, to: r.to, types: [], descs: [], byDesc: false, byDate: false, sort: "name_asc", chartMode: "month" };
}
var expStatsCfg = expStatsDefaultCfg();
try {
  var __es = JSON.parse(localStorage.getItem("md_exp_stats") || "{}") || {};
  if (localStorage.getItem("md_exp_stats_ver") === EXP_STATS_VER) {
    Object.keys(expStatsCfg).forEach(function(k) { if (k in __es) expStatsCfg[k] = __es[k]; });
  }
  if (!Array.isArray(expStatsCfg.types)) expStatsCfg.types = [];
  if (!Array.isArray(expStatsCfg.descs)) expStatsCfg.descs = [];
  if (!expStatsCfg.from && !expStatsCfg.to) { var __rr = expStatsMonthRange(); expStatsCfg.from = __rr.from; expStatsCfg.to = __rr.to; }
  if (["day", "month", "year"].indexOf(expStatsCfg.chartMode) === -1) expStatsCfg.chartMode = "month";
  localStorage.setItem("md_exp_stats_ver", EXP_STATS_VER);
  localStorage.setItem("md_exp_stats", JSON.stringify(expStatsCfg));
} catch (e) {}
function expStatsSave() { try { localStorage.setItem("md_exp_stats", JSON.stringify(expStatsCfg)); } catch (e) {} }
function expStatsSet(k, v) {
  expStatsCfg[k] = v; expStatsSave();
  updateExpStatsTable();
}
function expStatsSetChartMode(v) {
  expStatsCfg.chartMode = (["day", "month", "year"].indexOf(v) !== -1) ? v : "month";
  expStatsSave();
}
function expStatsSetSort(v) { expStatsCfg.sort = v; expStatsSave(); updateExpStatsTable(); }
function expStatsReset() {
  expStatsCfg = expStatsDefaultCfg(); expStatsSave();
  renderExpenseStatsModal();
}
function expStatsNorm(s) { return String(s || "").trim().toLowerCase().replace(/ё/g, "е"); }
function expStatsSortName(a, b) { return String(a || "").localeCompare(String(b || ""), "ru"); }
function expStatsSortBreak(list) {
  var mode = expStatsCfg.sort;
  list.sort(function(a, b) {
    var cmp = 0;
    if (mode === "sum_desc") cmp = (b.sum - a.sum) || expStatsSortName(a.name || a.desc || a.type, b.name || b.desc || b.type);
    else if (mode === "sum_asc") cmp = (a.sum - b.sum) || expStatsSortName(a.name || a.desc || a.type, b.name || b.desc || b.type);
    else if (mode === "name_desc") cmp = expStatsSortName(b.name || b.desc || b.type, a.name || a.desc || a.type);
    else cmp = expStatsSortName(a.name || a.desc || a.type, b.name || b.desc || b.type);
    return cmp;
  });
}
function expStatsSortDates(list) {
  list.sort(function(a, b) {
    if (a.key === "nodate" && b.key !== "nodate") return 1;
    if (b.key === "nodate" && a.key !== "nodate") return -1;
    if (a.ts !== b.ts) return a.ts - b.ts;
    return 0;
  });
}
function expStatsCollect() {
  var docs = appData.Expenses || [], typeSet = {}, descSet = {};
  ((appSettings.dicts && appSettings.dicts.expenseTypes) || []).forEach(function(t) {
    var v = String(t || "").trim(); if (v) typeSet[v] = 1;
  });
  docs.forEach(function(doc) {
    if (!doc || doc.Удалена) return;
    (doc.Расходы || []).forEach(function(r) {
      typeSet[String(r.ВидРасходаНаименование || "").trim() || "Без вида"] = 1;
      descSet[String(r.Описание || "").trim() || "Без описания"] = 1;
    });
  });
  return {
    types: Object.keys(typeSet).sort(expStatsSortName),
    descs: Object.keys(descSet).sort(expStatsSortName)
  };
}
function expStatsData() {
  var rows = [];
  var fromD = expStatsCfg.from ? new Date(expStatsCfg.from + "T00:00:00").getTime() : 0;
  var toD = expStatsCfg.to ? new Date(expStatsCfg.to + "T23:59:59").getTime() : 0;
  var typeFilter = {};
  (expStatsCfg.types || []).forEach(function(t) { typeFilter[expStatsNorm(t)] = 1; });
  var descFilter = {};
  (expStatsCfg.descs || []).forEach(function(d) { descFilter[expStatsNorm(d)] = 1; });
  var hasTypeF = Object.keys(typeFilter).length > 0, hasDescF = Object.keys(descFilter).length > 0;
  (appData.Expenses || []).forEach(function(doc) {
    if (!doc || doc.Удалена) return;
    var dd = parseRuDate(doc.Дата), ts = dd ? dd.getTime() : 0;
    if (fromD && (!ts || ts < fromD)) return;
    if (toD && (!ts || ts > toD)) return;
    var dateKey = dd ? dd.getFullYear() + "-" + pad2(dd.getMonth() + 1) + "-" + pad2(dd.getDate()) : "nodate";
    var dateLabel = dd ? pad2(dd.getDate()) + "." + pad2(dd.getMonth() + 1) + "." + dd.getFullYear() : "Без даты";
    var list = (doc.Расходы || []);
    if (!list.length) list = [{ ВидРасходаНаименование: doc.Содержание || "Без вида", Описание: "", СуммаРасхода: doc.Сумма || 0 }];
    list.forEach(function(r) {
      var type = String(r.ВидРасходаНаименование || "").trim() || "Без вида";
      var desc = String(r.Описание || "").trim() || "Без описания";
      var sum = round2(expNum(r.СуммаРасхода));
      if (hasTypeF && !typeFilter[expStatsNorm(type)]) return;
      if (hasDescF && !descFilter[expStatsNorm(desc)]) return;
      rows.push({ type: type, desc: desc, sum: sum, dateKey: dateKey, dateLabel: dateLabel, dateTs: ts });
    });
  });
  var map = {}, groups = [];
  rows.forEach(function(r) {
    if (!map[r.type]) { map[r.type] = { type: r.type, name: r.type, count: 0, sum: 0, descs: {}, dOrder: [], dates: {}, dtOrder: [] }; groups.push(map[r.type]); }
    var g = map[r.type]; g.count++; g.sum = round2(g.sum + r.sum);
    if (!g.descs[r.desc]) { g.descs[r.desc] = { desc: r.desc, name: r.desc, count: 0, sum: 0, dates: {}, dtOrder: [] }; g.dOrder.push(r.desc); }
    var dg = g.descs[r.desc]; dg.count++; dg.sum = round2(dg.sum + r.sum);
    if (!g.dates[r.dateKey]) { g.dates[r.dateKey] = { key: r.dateKey, label: r.dateLabel, ts: r.dateTs, count: 0, sum: 0 }; g.dtOrder.push(r.dateKey); }
    g.dates[r.dateKey].count++; g.dates[r.dateKey].sum = round2(g.dates[r.dateKey].sum + r.sum);
    if (!dg.dates[r.dateKey]) { dg.dates[r.dateKey] = { key: r.dateKey, label: r.dateLabel, ts: r.dateTs, count: 0, sum: 0 }; dg.dtOrder.push(r.dateKey); }
    dg.dates[r.dateKey].count++; dg.dates[r.dateKey].sum = round2(dg.dates[r.dateKey].sum + r.sum);
  });
  groups.forEach(function(g) {
    g.dList = g.dOrder.map(function(k) { return g.descs[k]; });
    g.dtList = g.dtOrder.map(function(k) { return g.dates[k]; });
    expStatsSortDates(g.dtList);
    g.dList.forEach(function(d) {
      d.dtList = d.dtOrder.map(function(k) { return d.dates[k]; });
      expStatsSortDates(d.dtList);
    });
    expStatsSortBreak(g.dList);
  });
  expStatsSortBreak(groups);
  var total = { count: 0, sum: 0 };
  groups.forEach(function(g) { total.count += g.count; total.sum = round2(total.sum + g.sum); });
  var lists = expStatsCollect();
  return { groups: groups, total: total, types: lists.types, descs: lists.descs };
}
function expStatsTableHtml(data) {
  function row(label, count, sum, cls) {
    return '<tr class="' + cls + '"><td>' + esc(label) + '</td><td>' + count + '</td><td class="stats-sum">' + esc(fmtMoney(sum)) + '</td></tr>';
  }
  var html = "";
  data.groups.forEach(function(g) {
    html += row(g.type, g.count, g.sum, "stats-main");
    if (expStatsCfg.byDesc) {
      g.dList.forEach(function(d) {
        html += row("↳ " + d.desc, d.count, d.sum, "stats-sub");
        if (expStatsCfg.byDate) d.dtList.forEach(function(dt) { html += row("• " + dt.label, dt.count, dt.sum, "stats-sub2"); });
      });
    } else if (expStatsCfg.byDate) {
      g.dtList.forEach(function(dt) { html += row("↳ " + dt.label, dt.count, dt.sum, "stats-sub"); });
    }
  });
  if (!html) html = '<tr><td colspan="3" class="stats-empty">Нет данных</td></tr>';
  return html;
}
function updateExpStatsTable() {
  var data = expStatsData();
  var tb = document.getElementById("statsTbody"), tf = document.getElementById("statsTfoot");
  if (tb) tb.innerHTML = expStatsTableHtml(data);
  if (tf) tf.innerHTML = '<tr><td>Итого</td><td>' + data.total.count + '</td><td class="stats-sum">' + esc(fmtMoney(data.total.sum)) + '</td></tr>';
}
function expStatsMultiLabel(kind) {
  var arr = kind === "types" ? (expStatsCfg.types || []) : (expStatsCfg.descs || []);
  var all = kind === "types" ? "Все виды" : "Все описания";
  if (!arr.length) return all;
  if (arr.length === 1) return arr[0];
  return arr.length + " выбрано";
}
var EXP_STATS_SELECT_SVG = '<svg class="csel-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
function expStatsMultiSelect(kind, options) {
  var arr = kind === "types" ? (expStatsCfg.types || []) : (expStatsCfg.descs || []);
  var all = kind === "types" ? "Все виды" : "Все описания";
  var opts = '<div class="csel-opt' + (!arr.length ? " sel" : "") + '" data-mv="" onclick="expStatsToggleMulti(\'' + kind + '\',\'\',event)"><span>' + esc(all) + '</span>' + (!arr.length ? '<span class="csel-chk">✓</span>' : "") + '</div>';
  (options || []).forEach(function(o) {
    var isS = arr.indexOf(o) !== -1;
    opts += '<div class="csel-opt' + (isS ? " sel" : "") + '" data-mv="' + esc(o) + '" onclick="expStatsToggleMulti(\'' + kind + '\',this.getAttribute(\'data-mv\'),event)"><span>' + esc(o) + '</span>' + (isS ? '<span class="csel-chk">✓</span>' : "") + '</div>';
  });
  return '<div class="csel multi" data-multi="' + kind + '" data-all="' + esc(all) + '"><div class="csel-btn" role="button" tabindex="0" onclick="toggleCSel(this,event)"><span class="csel-val">' + esc(expStatsMultiLabel(kind)) + '</span>' + EXP_STATS_SELECT_SVG + '</div><div class="csel-list">' + opts + '</div></div>';
}
function expStatsToggleMulti(kind, val, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var arr = kind === "types" ? expStatsCfg.types : expStatsCfg.descs;
  if (!Array.isArray(arr)) { arr = []; if (kind === "types") expStatsCfg.types = arr; else expStatsCfg.descs = arr; }
  if (!val) arr.length = 0;
  else {
    var i = arr.indexOf(val);
    if (i >= 0) arr.splice(i, 1); else arr.push(val);
  }
  expStatsSave();
  var box = ev && ev.target && ev.target.closest ? ev.target.closest(".csel") : null;
  if (box) {
    var first = !arr.length;
    box.querySelectorAll(".csel-opt").forEach(function(o) {
      var v = o.getAttribute("data-mv") || "";
      var isS = v === "" ? first : arr.indexOf(v) !== -1;
      o.classList.toggle("sel", isS);
      var chk = o.querySelector(".csel-chk");
      if (isS && !chk) o.insertAdjacentHTML("beforeend", '<span class="csel-chk">✓</span>');
      else if (!isS && chk) chk.remove();
    });
    var lbl = box.querySelector(".csel-val");
    if (lbl) lbl.textContent = expStatsMultiLabel(kind);
  }
  updateExpStatsTable();
}
var STATS_FILTER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>';
function toggleStatsFilters(ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var m = document.getElementById("mSheet"); if (!m) return;
  var hidden = m.classList.toggle("stats-filters-hidden");
  var btn = document.getElementById("statsFiltersBtn");
  if (btn) {
    btn.classList.toggle("active", !hidden);
    btn.setAttribute("aria-expanded", hidden ? "false" : "true");
    var t = hidden ? "Показать отбор" : "Скрыть отбор";
    btn.title = t; btn.setAttribute("aria-label", t);
  }
  if (!hidden && m.classList.contains("vac-stats-modal")) setTimeout(function() { if (typeof updateVacationStatsView === "function") updateVacationStatsView(); }, 60);
}
function renderExpenseStatsModal() {
  var m = document.getElementById("mSheet"); if (!m) return;
  var data = expStatsData();
  var sortOpts = [{ v: "name_asc", l: "По алфавиту ↑" }, { v: "name_desc", l: "По алфавиту ↓" }, { v: "sum_desc", l: "Сумма ↓" }, { v: "sum_asc", l: "Сумма ↑" }];
  var rowsHtml = expStatsTableHtml(data);
  document.body.classList.add("form-open");
  m.classList.remove("list-modal", "exp-doc-modal", "exp-row-modal", "buy-modal", "buy-item-modal", "exp-chart-modal", "stats-filters-hidden");
  m.classList.add("form-modal", "exp-stats-modal", "stats-filters-hidden");
  m.innerHTML = '<div class="m-head"><h2>Сводная статистика</h2><div class="m-head-acts"><button type="button" class="close-round stats-filters-btn" id="statsFiltersBtn" onclick="toggleStatsFilters(event)" title="Показать отбор" aria-label="Показать отбор" aria-expanded="false">' + STATS_FILTER_SVG + '</button><button type="button" class="close-round" onclick="closeModal(true)" title="Закрыть" aria-label="Закрыть">' + X_SVG + '</button></div></div>' +
    '<div class="form-card stats-card">' +
      '<div class="stats-filters">' +
        '<div class="row2"><div class="fg"><label>С даты</label><input type="date" class="fc" value="' + esc(expStatsCfg.from || "") + '" onchange="expStatsSet(\'from\',this.value)" /></div><div class="fg"><label>По дату</label><input type="date" class="fc" value="' + esc(expStatsCfg.to || "") + '" onchange="expStatsSet(\'to\',this.value)" /></div></div>' +
        '<div class="row2"><div class="fg"><label>Вид расхода</label>' + expStatsMultiSelect("types", data.types) + '</div><div class="fg"><label>Сортировка</label>' + buildSelect("", sortOpts, expStatsCfg.sort || "name_asc", "expStatsSetSort(value)") + '</div></div>' +
        '<div class="fg"><label>Описание</label>' + expStatsMultiSelect("descs", data.descs) + '</div>' +
        '<div class="stats-checks"><label class="chk-row"><input type="checkbox" ' + (expStatsCfg.byDesc ? "checked" : "") + ' onchange="expStatsSet(\'byDesc\',this.checked)" /> Разрез по описанию</label><label class="chk-row"><input type="checkbox" ' + (expStatsCfg.byDate ? "checked" : "") + ' onchange="expStatsSet(\'byDate\',this.checked)" /> Разрез по дате</label></div>' +
      '</div>' +
      '<div class="stats-body"><table class="stats-table"><thead><tr><th>Вид расхода</th><th>Кол-во</th><th>Сумма</th></tr></thead><tbody id="statsTbody">' + rowsHtml + '</tbody><tfoot id="statsTfoot"><tr><td>Итого</td><td>' + data.total.count + '</td><td class="stats-sum">' + esc(fmtMoney(data.total.sum)) + '</td></tr></tfoot></table></div>' +
    '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-sec" onclick="expStatsReset()">Сбросить отбор</button></div>';
  openModalSheet();
}
function openExpenseStats() { renderExpenseStatsModal(); }

/* ---------- График отпусков ---------- */
var VAC_PALETTE = ["#4da3ff", "#ff8a1a", "#30d158", "#af7aff", "#ff5f8f", "#2dd4bf", "#facc15", "#94a3b8"];
var vacStatsCfg = { employees: [], from: "", to: "" };
function vacDefaultPeriod() {
  var now = getTZNow(), y = now.getFullYear(), m = now.getMonth();
  var from = y + "-" + pad2(m + 1) + "-" + pad2(now.getDate());
  var toYear = m >= 9 ? y + 1 : y;
  return { from: from, to: toYear + "-12-31" };
}
var VAC_STATS_VER = "20261220l";
try {
  var __vs = JSON.parse(localStorage.getItem("md_vac_stats") || "{}") || {};
  if (localStorage.getItem("md_vac_stats_ver") === VAC_STATS_VER) {
    if (Array.isArray(__vs.employees)) vacStatsCfg.employees = __vs.employees;
    if (__vs.from) vacStatsCfg.from = __vs.from;
    if (__vs.to) vacStatsCfg.to = __vs.to;
  }
} catch (e) {}
(function() {
  var def = vacDefaultPeriod();
  if (!vacStatsCfg.from || !vacStatsCfg.to) { vacStatsCfg.from = def.from; vacStatsCfg.to = def.to; }
  try { localStorage.setItem("md_vac_stats_ver", VAC_STATS_VER); localStorage.setItem("md_vac_stats", JSON.stringify(vacStatsCfg)); } catch (e) {}
})();
function vacShortFio(name) {
  var parts = String(name || "").trim().split(/\s+/).filter(function(x) { return !!x; });
  if (!parts.length) return "Без сотрудника";
  if (parts.length === 1) return parts[0];
  var ini = "";
  for (var i = 1; i < parts.length; i++) ini += parts[i].charAt(0).toUpperCase() + ".";
  return parts[0] + " " + ini;
}
function vacStatsSave() { try { localStorage.setItem("md_vac_stats", JSON.stringify(vacStatsCfg)); } catch (e) {} }
function vacStatsValidEmployees() {
  var seen = {}, out = [];
  (appData.Vacations || []).forEach(function(v) {
    var e = String((v && v.Сотрудник) || "").trim() || "Без сотрудника";
    if (!seen[e]) { seen[e] = 1; out.push(e); }
  });
  out.sort(function(a, b) { return a.localeCompare(b, "ru"); });
  return out;
}
function vacDayTs(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
function vacIsHoliday(d) {
  if (!d) return false;
  var m = d.getMonth() + 1, day = d.getDate();
  if (m === 1 && day <= 8) return true;
  if (m === 2 && day === 23) return true;
  if (m === 3 && day === 8) return true;
  if (m === 5 && day === 1) return true;
  if (m === 5 && day === 9) return true;
  if (m === 6 && day === 12) return true;
  if (m === 11 && day === 4) return true;
  return false;
}
function vacFmtDM(d) { return pad2(d.getDate()) + "." + pad2(d.getMonth() + 1); }
function vacFmtRange(s, e) {
  var a = pad2(s.getDate()) + "." + pad2(s.getMonth() + 1) + "." + s.getFullYear();
  var b = pad2(e.getDate()) + "." + pad2(e.getMonth() + 1) + "." + e.getFullYear();
  return a === b ? a : a + " – " + b;
}
function vacParseInDate(s) {
  if (!s) return null;
  var p = String(s).split("-"); if (p.length !== 3) return null;
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  return isNaN(d.getTime()) ? null : d;
}
function vacStatsPeriod() {
  var def = vacDefaultPeriod();
  var from = vacParseInDate(vacStatsCfg.from), to = vacParseInDate(vacStatsCfg.to);
  if (!from || !to) {
    vacStatsCfg.from = def.from; vacStatsCfg.to = def.to;
    from = vacParseInDate(def.from); to = vacParseInDate(def.to);
  }
  if (from.getTime() > to.getTime()) { var t = from; from = to; to = t; }
  return { from: from, to: to };
}
function vacStatsSetPeriod(key, val) {
  if (!val) {
    var def = vacDefaultPeriod();
    vacStatsCfg.from = def.from; vacStatsCfg.to = def.to;
  } else {
    vacStatsCfg[key] = val;
  }
  var p = vacStatsPeriod();
  vacStatsCfg.from = p.from.getFullYear() + "-" + pad2(p.from.getMonth() + 1) + "-" + pad2(p.from.getDate());
  vacStatsCfg.to = p.to.getFullYear() + "-" + pad2(p.to.getMonth() + 1) + "-" + pad2(p.to.getDate());
  vacStatsSave();
  var fi = document.getElementById("vac_from"), ti = document.getElementById("vac_to");
  if (fi) fi.value = vacStatsCfg.from;
  if (ti) ti.value = vacStatsCfg.to;
  updateVacationStatsView();
}
function vacStatsData() {
  var period = vacStatsPeriod();
  var from = period.from, to = period.to;
  var fromTs = vacDayTs(from), toTs = vacDayTs(to);
  var allEmps = vacStatsValidEmployees();
  var selMap = {};
  (vacStatsCfg.employees || []).forEach(function(e) { var v = String(e || "").trim() || "Без сотрудника"; selMap[v] = 1; });
  var hasSel = Object.keys(selMap).length > 0;
  var vacations = [];
  (appData.Vacations || []).forEach(function(v, idx) {
    if (!v) return;
    var emp = String(v.Сотрудник || "").trim() || "Без сотрудника";
    if (hasSel && !selMap[emp]) return;
    var s = parseRuDate(v.ДатаНачала), e = parseRuDate(v.ДатаОкончания);
    if (!s && !e) return;
    if (!s) s = e; if (!e) e = s;
    if (e.getTime() < s.getTime()) { var t = s; s = e; e = t; }
    var sTs = vacDayTs(s), eTs = vacDayTs(e);
    if (eTs < fromTs || sTs > toTs) return;
    vacations.push({ i: idx, v: v, emp: emp, s: s, e: e, sTs: sTs, eTs: eTs });
  });
  var emps = [];
  if (hasSel) {
    allEmps.forEach(function(e) { if (selMap[e]) emps.push(e); });
    (vacStatsCfg.employees || []).forEach(function(e) { var nm = String(e || "").trim() || "Без сотрудника"; if (emps.indexOf(nm) === -1) emps.push(nm); });
  } else {
    var ew = {};
    vacations.forEach(function(v) { ew[v.emp] = 1; });
    emps = allEmps.filter(function(e) { return ew[e]; });
  }
  var colors = {};
  allEmps.forEach(function(e, idx) { colors[e] = VAC_PALETTE[idx % VAC_PALETTE.length]; });
  emps.forEach(function(e, idx) { if (!colors[e]) colors[e] = VAC_PALETTE[idx % VAC_PALETTE.length]; });
  var days = [], dayMap = {};
  var cur = new Date(from.getTime());
  while (cur.getTime() <= to.getTime()) {
    var ts = vacDayTs(cur);
    var dObj = {
      ts: ts, date: new Date(cur.getTime()), day: cur.getDate(), month: cur.getMonth(), year: cur.getFullYear(),
      weekday: cur.getDay(), isWeekend: cur.getDay() === 0 || cur.getDay() === 6, isHoliday: vacIsHoliday(cur), cells: {}, count: 0, overlap: false
    };
    days.push(dObj); dayMap[ts] = dObj;
    cur.setDate(cur.getDate() + 1);
  }
  vacations.forEach(function(v) {
    var start = new Date(Math.max(v.sTs, fromTs)), endTs = Math.min(v.eTs, toTs);
    while (vacDayTs(start) <= endTs) {
      var d = dayMap[vacDayTs(start)];
      if (d && !d.cells[v.emp]) { d.cells[v.emp] = { v: v, color: colors[v.emp] || VAC_PALETTE[0] }; d.count++; }
      start.setDate(start.getDate() + 1);
    }
  });
  days.forEach(function(d) { d.overlap = d.count > 1; });
  return { days: days, emps: emps, colors: colors, from: from, to: to, count: vacations.length, allEmps: allEmps };
}
function vacEmpMultiLabel() {
  var arr = vacStatsCfg.employees || [];
  if (!arr.length) return "Все сотрудники";
  if (arr.length === 1) return arr[0];
  return arr.length + " выбрано";
}
var VAC_SELECT_SVG = '<svg class="csel-arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
function vacEmpMultiSelect(emps) {
  var arr = vacStatsCfg.employees || [];
  var opts = '<div class="csel-opt' + (!arr.length ? " sel" : "") + '" data-mv="" onclick="vacEmpToggle(\'\',event)"><span>Все сотрудники</span>' + (!arr.length ? '<span class="csel-chk">✓</span>' : '') + '</div>';
  (emps || []).forEach(function(e) {
    var isS = arr.indexOf(e) !== -1;
    opts += '<div class="csel-opt' + (isS ? " sel" : "") + '" data-mv="' + esc(e) + '" onclick="vacEmpToggle(this.getAttribute(\'data-mv\'),event)"><span>' + esc(e) + '</span>' + (isS ? '<span class="csel-chk">✓</span>' : '') + '</div>';
  });
  return '<div class="csel multi" id="vacEmpCsel"><div class="csel-btn" role="button" tabindex="0" onclick="toggleCSel(this,event)"><span class="csel-val">' + esc(vacEmpMultiLabel()) + '</span>' + VAC_SELECT_SVG + '</div><div class="csel-list">' + opts + '</div></div>';
}
function vacEmpToggle(val, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  var arr = vacStatsCfg.employees;
  if (!Array.isArray(arr)) arr = vacStatsCfg.employees = [];
  if (!val) arr.length = 0;
  else {
    var i = arr.indexOf(val);
    if (i >= 0) arr.splice(i, 1); else arr.push(val);
  }
  vacStatsSave();
  var box = ev && ev.target && ev.target.closest ? ev.target.closest(".csel") : document.getElementById("vacEmpCsel");
  if (box) {
    var first = !arr.length;
    box.querySelectorAll(".csel-opt").forEach(function(o) {
      var v = o.getAttribute("data-mv") || "";
      var isS = v === "" ? first : arr.indexOf(v) !== -1;
      o.classList.toggle("sel", isS);
      var chk = o.querySelector(".csel-chk");
      if (isS && !chk) o.insertAdjacentHTML("beforeend", '<span class="csel-chk">✓</span>');
      else if (!isS && chk) chk.remove();
    });
    var lbl = box.querySelector(".csel-val");
    if (lbl) lbl.textContent = vacEmpMultiLabel();
  }
  updateVacationStatsView();
}
function vacChartHtml(data) {
  if (!data.days.length) return '<div class="vac-empty">Выберите период</div>';
  if (!data.count || !data.emps.length) return '<div class="vac-empty">Нет отпусков в выбранном периоде</div>';
  var manyCols = data.emps.length > 5;
  var colW = manyCols ? 38 : 64;
  var cols = "48px repeat(" + data.emps.length + ", minmax(" + colW + "px, 1fr))";
  var minW = 48 + data.emps.length * colW;
  var todayTs = vacDayTs(getTZNow());
  var html = '<div class="vac-grid-wrap"><div class="vac-grid' + (manyCols ? " many-cols" : "") + '" style="grid-template-columns:' + cols + ';min-width:' + minW + 'px">';
  html += '<div class="vac-grid-corner">Дата</div>';
  data.emps.forEach(function(e) {
    var col = data.colors[e] || VAC_PALETTE[0];
    html += '<div class="vac-emp-head" title="' + esc(e) + '" style="border-bottom-color:' + col + '"><span>' + esc(vacShortFio(e)) + '</span></div>';
  });
  var curM = -1, curY = -1;
  data.days.forEach(function(d) {
    if (d.month !== curM || d.year !== curY) {
      curM = d.month; curY = d.year;
      html += '<div class="vac-month-sep" style="grid-column:1/-1">' + esc(MONTHS_NOM_RU[d.month] + " " + d.year) + '</div>';
    }
    html += '<div class="vac-day-lbl' + (d.isWeekend ? " weekend" : "") + (d.isHoliday ? " holiday" : "") + (d.ts === todayTs ? " today" : "") + (d.overlap ? " overlap" : "") + '">' +
      '<span class="vac-day-num">' + pad2(d.day) + '</span><span class="vac-day-wd">' + DAYS_RU[d.weekday].slice(0, 2).toLowerCase() + '</span>' +
      (d.overlap ? '<span class="vac-day-cnt">∩' + d.count + '</span>' : '') + '</div>';
    data.emps.forEach(function(e) {
      var c = d.cells[e];
      var cellCls = "vac-cell" + (d.isWeekend ? " weekend" : "") + (d.isHoliday ? " holiday" : "") + (d.ts === todayTs ? " today" : "");
      if (c) html += '<div class="' + cellCls + ' filled" style="background:' + c.color + '" title="' + esc(e + ": " + vacFmtRange(c.v.s, c.v.e)) + '"></div>';
      else html += '<div class="' + cellCls + '"></div>';
    });
  });
  html += '</div></div>';
  var ovDays = data.days.filter(function(d) { return d.overlap; }).length;
  html += '<div class="vac-chart-meta">Отпусков: ' + data.count + (ovDays ? ' · дней пересечений: ' + ovDays : '') + '</div>';
  return html;
}
function updateVacationStatsView() {
  var data = vacStatsData();
  var chart = document.getElementById("vacChartBox"); if (chart) chart.innerHTML = vacChartHtml(data);
  var cnt = document.getElementById("vacStatsCnt"); if (cnt) cnt.textContent = String(data.count);
}
function vacStatsReset() {
  var def = vacDefaultPeriod();
  vacStatsCfg = { employees: [], from: def.from, to: def.to };
  vacStatsSave();
  renderVacationStatsModal();
}
function renderVacationStatsModal() {
  var m = document.getElementById("mSheet"); if (!m) return;
  var period = vacStatsPeriod();
  var data = vacStatsData();
  document.body.classList.add("form-open");
  m.classList.remove("list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-modal", "buy-item-modal", "vac-stats-modal", "stats-filters-hidden");
  m.classList.add("form-modal", "vac-stats-modal", "stats-filters-hidden");
  m.innerHTML = '<div class="m-head"><h2>График</h2><div class="m-head-acts"><button type="button" class="close-round stats-filters-btn" id="statsFiltersBtn" onclick="toggleStatsFilters(event)" title="Показать отбор" aria-label="Показать отбор" aria-expanded="false">' + STATS_FILTER_SVG + '</button><button type="button" class="close-round" onclick="closeModal(true)" title="Закрыть" aria-label="Закрыть">' + X_SVG + '</button></div></div>' +
    '<div class="form-card vac-stats-card">' +
      '<div class="stats-filters">' +
        '<div class="row2"><div class="fg"><label>Период с</label><input type="date" class="fc" id="vac_from" value="' + esc(vacStatsCfg.from || "") + '" onchange="vacStatsSetPeriod(\'from\',this.value)" /></div><div class="fg"><label>По дату</label><input type="date" class="fc" id="vac_to" value="' + esc(vacStatsCfg.to || "") + '" onchange="vacStatsSetPeriod(\'to\',this.value)" /></div></div>' +
        '<div class="fg"><label>Сотрудники</label>' + vacEmpMultiSelect(data.allEmps) + '</div>' +
      '</div>' +
      '<div class="vac-stats-body">' +
        '<div class="vac-section-title">График <span class="exp-rows-cnt" id="vacStatsCnt">' + data.count + '</span></div>' +
        '<div class="vac-chart-box" id="vacChartBox">' + vacChartHtml(data) + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="m-foot"><button type="button" class="btn btn-sec" onclick="vacStatsReset()">Сбросить отбор</button></div>';
  openModalSheet();
}
function openVacationStats() { renderVacationStatsModal(); }

/* ---------- Карточка напоминания ---------- */
var reminderCtx = { kind: null, id: null, action: null, date: null, timer: null, seconds: 0, labels: {} };
function reminderTexts(kind, item) {
  kind = kind || "All"; item = item || {};
  if (kind === "Buy") {
    var goods = (item.Товары || []).filter(function(x) { return x && !x.Куплено && !x.Отменено; });
    var places = [], seen = {};
    goods.forEach(function(x) { var p = String(x.Место || "").trim(); if (p && !seen[p]) { seen[p] = 1; places.push(p); } });
    var n = goods.length;
    var word = (n % 10 === 1 && n % 100 !== 11) ? "пункт" : ((n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? "пункта" : "пунктов");
    return {
      title: String(item.Название || "Новый список"),
      body: n ? ("Осталось выполнить: " + n + " " + word + (places.length ? " (" + places.join(", ") + ")" : "")) : "Все пункты выполнены или список пуст"
    };
  }
  return { title: String(item.Категория || "Дело"), body: String(item.ТекстДела || "Напоминание") };
}
function findReminderItem(kind, id) {
  var arr = appData[kind] || [];
  for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].Идентификатор || "") === String(id)) return arr[i];
  return null;
}
function resetReminderCtx() {
  if (reminderCtx.timer) clearTimeout(reminderCtx.timer);
  reminderCtx.kind = null; reminderCtx.id = null; reminderCtx.action = null; reminderCtx.date = null; reminderCtx.timer = null; reminderCtx.seconds = 0;
}
function reminderResetLabels() {
  var ids = { remBtnDone: "Выполнить", remBtnCancel: "Отменить", remBtnResched: "Перенести" };
  Object.keys(ids).forEach(function(id) {
    var b = document.getElementById(id); if (!b) return;
    b.classList.remove("counting"); b.disabled = false;
    var sp = b.querySelector("span"); if (sp) sp.textContent = ids[id];
    b.style.removeProperty("--rem-prog");
  });
  var cd = document.getElementById("remCountdown"); if (cd) cd.classList.remove("show");
}
function reminderCancelCountdown(silent) {
  if (!reminderCtx.timer) return false;
  clearTimeout(reminderCtx.timer);
  reminderCtx.timer = null; reminderCtx.action = null; reminderCtx.date = null; reminderCtx.seconds = 0;
  reminderResetLabels();
  if (!silent) showToast("Действие отменено");
  return true;
}
function closeReminderCard() {
  reminderCancelCountdown(true);
  var m = document.getElementById("mSheet");
  if (m && m.classList.contains("rem-modal")) { resetReminderCtx(); closeModal(true); }
  else resetReminderCtx();
}
function reminderQuickDatesHtml() {
  var now = getTZNow(), html = "";
  function absVal(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  function btn(d, label, showTime) {
    var sub = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + (showTime ? " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) : "");
    return '<button type="button" class="rem-date-opt" onclick="reminderStart(\'resched\',event,\'' + absVal(d) + '\')">' + label + ' <small>' + sub + '</small></button>';
  }
  var mins = [30, 60, 120, 180], mlbl = { 30: "Через 30 мин", 60: "Через 1 ч", 120: "Через 2 ч", 180: "Через 3 ч" };
  mins.forEach(function(m) { var t = new Date(now.getTime() + m * 60000); html += btn(t, mlbl[m], true); });
  [18, 20].forEach(function(h) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, 0, 0);
    if (d.getTime() <= now.getTime()) d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, h, 0, 0);
    var sameDay = d.getDate() === now.getDate() && d.getMonth() === now.getMonth();
    html += btn(d, (sameDay ? "Сегодня " : "Завтра ") + h + ":00", true);
  });
  var d8 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8, 0, 0);
  html += btn(d8, "Завтра 8:00", true);
  var cur = reminderCtx && reminderCtx.kind && reminderCtx.id ? findReminderItem(reminderCtx.kind, reminderCtx.id) : null;
  var base = cur ? (parseRuDate(cur.Напоминание) || parseRuDate(cur.ДатаВыполнения) || parseRuDate(cur.Дата)) : null;
  var bh = base ? base.getHours() : now.getHours(), bm = base ? base.getMinutes() : now.getMinutes();
  for (var off = 2; off <= 7; off++) {
    var dd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off, bh, bm, 0);
    html += btn(dd, off === 7 ? "Через неделю" : "Через " + off + " дн.", true);
  }
  return html;
}
function openReminderCard(kind, id) {
  kind = kind === "Buy" ? "Buy" : "All";
  var item = findReminderItem(kind, id);
  if (!item) { showToast("Напоминание не найдено"); return; }
  if (item.Напоминание && !item.НапоминаниеОтправлено) {
    item.НапоминаниеОтправлено = true;
    try { if (typeof queueSheetUpsert === "function") queueSheetUpsert(kind, item); } catch (e) {}
    try { saveSt(); } catch (e) {}
    try { if (typeof updateReminderBadge === "function") updateReminderBadge(); } catch (e) {}
  }
  resetReminderCtx();
  var m = document.getElementById("mSheet"); if (!m) { showToast("Не удалось открыть напоминание"); return; }
  reminderCtx.kind = kind; reminderCtx.id = id; cardDirty = false;
  var texts = reminderTexts(kind, item);
  var rd = parseRuDate(item.Напоминание);
  var dtTxt = item.Напоминание ? (fmtDateWithWeekday(item.Напоминание) + (rd ? " · " + pad2(rd.getHours()) + ":" + pad2(rd.getMinutes()) : "")) : "Без даты";
  modalCtx = { sh: null, idx: -1, isNew: false };
  document.body.classList.add("form-open");
  m.classList.remove("list-modal", "exp-doc-modal", "exp-row-modal", "exp-stats-modal", "buy-modal", "buy-item-modal", "vac-stats-modal", "rem-modal", "stats-filters-hidden");
  m.classList.add("form-modal", "rem-modal");
  m.innerHTML = '<div class="m-head"><h2>' + esc(texts.title) + '</h2><div class="m-head-acts">' + shareCardHtml() + '<button type="button" class="close-round" title="Закрыть" aria-label="Закрыть" onclick="closeReminderCard()">' + X_SVG + '</button></div></div>' +
    '<div class="form-card rem-card">' +
      '<div class="rem-actions">' +
        '<button type="button" class="rem-act rem-done" id="remBtnDone" onclick="reminderAction(\'done\',event)">' + SW_ICONS.done + '<span>Выполнить</span></button>' +
        '<button type="button" class="rem-act rem-cancel" id="remBtnCancel" onclick="reminderAction(\'cancel\',event)">' + SW_ICONS.cancel + '<span>Отменить</span></button>' +
        '<button type="button" class="rem-act rem-resched" id="remBtnResched" onclick="reminderAction(\'resched\',event)">' + SW_ICONS.resched + '<span>Перенести</span></button>' +
      '</div>' +
      '<div class="rem-date-pick" id="remDatePick">' +
        '<div class="rem-date-opts">' + reminderQuickDatesHtml() + '</div>' +
        '<div class="rem-date-custom"><input type="datetime-local" step="60" class="fc" id="remDateInput" value="' + toInDT(getTZNow()) + '" /><button type="button" class="btn btn-pri btn-sm" onclick="reminderStart(\'resched\',event,(document.getElementById(\'remDateInput\').value||\'\'))">Перенести</button></div>' +
      '</div>' +
      '<div class="rem-body">' +
        '<div class="rem-main-txt">' + esc(texts.body) + '</div>' +
        '<div class="rem-meta-line">🔔 ' + esc(dtTxt) + '</div>' +
      '</div>' +
      '<div class="rem-countdown" id="remCountdown"><span id="remCountdownTxt"></span><div class="rem-countdown-track"><div class="rem-countdown-fill" id="remCountdownFill"></div></div></div>' +
    '</div>';
  openModalSheet();
}
function reminderAction(action, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (reminderCancelCountdown(false)) return;
  if (action === "resched") {
    var p = document.getElementById("remDatePick");
    if (p) p.classList.toggle("open");
    return;
  }
  reminderStart(action, ev, "");
}
function reminderStart(action, ev, dateVal) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  if (reminderCancelCountdown(false)) return;
  if (!reminderCtx.kind || !reminderCtx.id) return;
  if (action === "resched") {
    if (!dateVal) { showToast("Выберите дату"); return; }
  }
  var labels = { done: "Выполнить", cancel: "Отменить", resched: "Перенести" };
  var btnId = action === "done" ? "remBtnDone" : action === "cancel" ? "remBtnCancel" : "remBtnResched";
  var btn = document.getElementById(btnId);
  if (!btn) return;
  reminderCtx.action = action; reminderCtx.date = dateVal || ""; reminderCtx.seconds = 3;
  var cd = document.getElementById("remCountdown"), cdt = document.getElementById("remCountdownTxt"), cdf = document.getElementById("remCountdownFill");
  if (cd) cd.classList.add("show");
  if (cdt) cdt.textContent = labels[action] + " через 3 с · нажмите ещё раз для отмены";
  if (cdf) { cdf.style.transition = "none"; cdf.style.width = "100%"; void cdf.offsetWidth; cdf.style.transition = "width 3s linear"; cdf.style.width = "0%"; }
  btn.classList.add("counting");
  function paint() { var b = document.getElementById(btnId); if (b) { var sp = b.querySelector("span"); if (sp) sp.textContent = labels[action] + " · " + Math.max(1, reminderCtx.seconds); } if (cdt) cdt.textContent = labels[action] + " через " + Math.max(1, reminderCtx.seconds) + " с · нажмите ещё раз для отмены"; }
  paint();
  function step() {
    reminderCtx.seconds--;
    if (reminderCtx.seconds <= 0) { reminderCtx.timer = null; var act = reminderCtx.action, dval = reminderCtx.date; reminderCtx.action = null; reminderCommit(act, dval); return; }
    paint();
    reminderCtx.timer = setTimeout(step, 1000);
  }
  reminderCtx.timer = setTimeout(step, 1000);
}
function reminderCommit(action, dateVal) {
  var kind = reminderCtx.kind, id = reminderCtx.id;
  if (!kind || !id) return;
  var item = findReminderItem(kind, id);
  if (!item) { closeReminderCard(); return; }
  var now = getTZNow(), actWord = action === "done" ? "Выполнено" : action === "cancel" ? "Отменено" : "Перенесено";
  if (action === "resched") {
    var m = String(dateVal || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2}))?/);
    if (!m) { closeReminderCard(); return; }
    var y = Number(m[1]), mo = Number(m[2]) - 1, day = Number(m[3]);
    var hasTime = m[4] !== undefined;
    if (kind === "Buy") {
      var oldBuyDate = parseRuDate(item.Дата) || parseRuDate(item.Напоминание);
      var bh = hasTime ? Number(m[4]) : (oldBuyDate ? oldBuyDate.getHours() : 9), bm = hasTime ? Number(m[5]) : (oldBuyDate ? oldBuyDate.getMinutes() : 0);
      var newBuyVal = fmtRuDT(new Date(y, mo, day, bh, bm, 0));
      item.Дата = newBuyVal;
      item.Напоминание = newBuyVal; item.НапоминаниеОтправлено = false;
      queueSheetUpsert("Buy", item);
    } else {
      var oldExec = parseRuDate(item.ДатаВыполнения) || parseRuDate(item.Напоминание);
      var eh = hasTime ? Number(m[4]) : (oldExec ? oldExec.getHours() : 9), em = hasTime ? Number(m[5]) : (oldExec ? oldExec.getMinutes() : 0);
      var newTaskVal = fmtRuDT(new Date(y, mo, day, eh, em, 0));
      var oldTaskVal = item.ДатаВыполнения;
      if (item.ДатаОкончания) item.ДатаОкончания = shiftTaskEndAfterDateChange(oldTaskVal, item.ДатаОкончания, newTaskVal) || "";
      item.ДатаВыполнения = newTaskVal;
      item.Напоминание = newTaskVal; item.НапоминаниеОтправлено = false;
      queueSheetUpsert("All", item);
    }
  } else {
    if (kind === "Buy") {
      item.Статус = action === "done" ? "Завершен" : "Отменен";
      item.Напоминание = ""; item.НапоминаниеОтправлено = false;
      queueSheetUpsert("Buy", item);
    } else {
      item.СтатусДела = action === "done" ? "Выполнено" : "Отменено";
      item.Напоминание = ""; item.НапоминаниеОтправлено = false;
      queueSheetUpsert("All", item);
      if (action === "done" && item.Повтор && typeof spawnNextRecurringForTask === "function") { try { spawnNextRecurringForTask(item); } catch (eRR) {} }
    }
  }
  saveSt();
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  if (typeof renderQuickBar === "function") renderQuickBar();
  reminderCancelCountdown(true);
  resetReminderCtx();
  closeModal(true);
  showToast(actWord);
  setTimeout(function() {
    if (currentTab !== kind) switchTab(kind);
    else { renderCurrentTab(); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {} }
  }, 280);
}

var pullState = { active: false, startY: 0, startX: 0, dist: 0, busy: false, moved: false };
function setListPullOffset(dist) {
  var aw = document.querySelector("#mainApp .app-wrap"); if (!aw) return;
  if (dist > 0) { aw.style.transition = "none"; aw.style.transform = "translateY(" + Math.round(dist) + "px)"; }
  else {
    aw.style.transition = "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)";
    aw.style.transform = "";
    clearTimeout(aw._pullResetTm);
    aw._pullResetTm = setTimeout(function() { if (!pullState.dist && pullState.active === false) { aw.style.transition = ""; aw.style.transform = ""; } }, 360);
  }
}
function setPtrHintState(text, opacity, ready) {
  var el = document.getElementById("ptrHint"); if (!el) return;
  if (text) el.textContent = text;
  el.style.opacity = String(opacity);
  el.classList.toggle("ready", !!ready);
}
function updatePull(d) {
  var dist = Math.round(Math.min(d, 120));
  if (pullState.busy || connState.hold) return;
  setListPullOffset(dist);
  if (dist > 4) {
    var ready = dist >= 56;
    setPtrHintState(ready ? "Отпустите для обновления" : "Потяните вниз…", Math.min(0.85, 0.28 + dist / 110), ready);
    connBadgeSet("pull", { ready: ready, pct: Math.round(Math.min(dist / 56, 1) * 100), deg: Math.round(Math.min(dist / 56, 1) * 180 + Math.max(0, dist - 56) * 1.5) });
  } else {
    setPtrHintState("", 0, false);
    refreshConnBadge(true);
  }
}
function doPullRefresh() {
  if (pullState.busy || connState.hold) return;
  if (currentTab === "Settings") return;
  if (typeof isSyncPaused === "function" && isSyncPaused()) {
    if (typeof showToast === "function") showToast("Синхронизация приостановлена — нажмите на облачко, чтобы включить");
    refreshConnBadge(true);
    return;
  }
  if (typeof anySyncEnabled === "function" && !anySyncEnabled()) {
    if (typeof showToast === "function") showToast("Синхронизация выключена");
    refreshConnBadge(true);
    return;
  }
  pullState.busy = true; pullState.active = false; pullState.dist = 0;
  connState.hold = true;
  clearTimeout(connState.holdTimer);
  connBadgeSet("loading");
  setListPullOffset(30);
  setPtrHintState("Обновление…", 0.7, false);
  var finish = function(ok) {
    pullState.busy = false;
    setListPullOffset(0);
    setPtrHintState("", 0, false);
    connState.hold = true;
    clearTimeout(connState.holdTimer);
    connBadgeSet(ok ? "ok" : "err");
    connState.holdTimer = setTimeout(function() {
      connState.hold = false;
      refreshConnBadge(true);
    }, 3000);
  };
  var pr;
  try { pr = syncSheetData(true); }
  catch (e) { pr = false; }
  Promise.resolve(pr).then(function(ok) { finish(ok !== false); }, function() { finish(false); });
}
function initPullRefresh() {
  function canPull() {
    return currentTab !== "Settings" && !document.body.classList.contains("modal-open") &&
      !document.body.classList.contains("kb-open") && !document.body.classList.contains("pp-open") &&
      !document.body.classList.contains("tcal-dragging") && !(typeof isSyncPaused === "function" && isSyncPaused()) &&
      !window.__mdSelecting && listScrollTop() <= 0 && !getOpenSwipeWrap();
  }
  document.addEventListener("touchstart", function(e) {
    if (window.__mdSelecting || pullState.busy || connState.hold || e.touches.length !== 1 || !canPull()) return;
    var t = e.target;
    if (t && t.closest && t.closest(".dock, .page-picker, .csel, .csel-list, .desc-menu, .active-filters")) return;
    pullState.active = true; pullState.startY = e.touches[0].clientY; pullState.startX = e.touches[0].clientX; pullState.dist = 0; pullState.moved = false;
  }, { passive: true });
  document.addEventListener("touchmove", function(e) {
    if (!pullState.active) return;
    if (window.__mdSelecting) {
      pullState.active = false;
      if (pullState.dist > 0) { pullState.dist = 0; updatePull(0); }
      return;
    }
    if (window.__mdTouchAxis === "h") {
      pullState.active = false; pullState.dist = 0; updatePull(0); return;
    }
    var dx = e.touches[0].clientX - pullState.startX;
    var dy = e.touches[0].clientY - pullState.startY;
    if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.08) {
      pullState.active = false; pullState.dist = 0; updatePull(0); return;
    }
    if (dy <= 0 || listScrollTop() > 0) {
      if (pullState.dist > 0) { pullState.dist = 0; updatePull(0); }
      if (dy < -12 || listScrollTop() > 0) pullState.active = false;
      return;
    }
    if (!canPull()) { pullState.active = false; pullState.dist = 0; updatePull(0); return; }
    if (e.cancelable) e.preventDefault();
    pullState.moved = true;
    pullState.dist = Math.min(dy * 0.55, 120);
    updatePull(pullState.dist);
  }, { passive: false });
  function endPull() {
    if (!pullState.active) return;
    pullState.active = false;
    if (pullState.dist >= 56) doPullRefresh();
    else { pullState.dist = 0; updatePull(0); }
  }
  document.addEventListener("touchend", endPull, { passive: true });
  document.addEventListener("touchcancel", function() {
    if (pullState.active) { pullState.active = false; pullState.dist = 0; updatePull(0); }
  }, { passive: true });
}
function sheetDragScale(dist) {
  return Math.max(0.86, 1 / (1 + Math.max(0, dist) / 620));
}
function initModalSwipe() {
  var m = document.getElementById("mSheet"), ov = document.getElementById("mOv"); if (!m) return;
  var startY = 0, dy = 0, active = false, pid = null, baseBlur = 12;
  function clearOvDrag() { if (ov) { ov.style.removeProperty("--modal-blur"); ov.style.transition = ""; ov.style.opacity = ""; } }
  function resetBackdrop() { clearOvDrag(); }
  m.addEventListener("pointerdown", function(e) {
    if (edgeBackPid !== null && e.pointerId === edgeBackPid) return;
    if (!m.classList.contains("form-modal")) return;
    var stageScroll = e.target.closest(".vac-stats-body, .vac-grid-wrap, .stats-body");
    if (stageScroll && stageScroll.scrollTop > 1) return;
    if (e.target.closest("button,input,textarea,select,label.chk-row,.csel,.adv-panel,.m-foot,.adv-bar,.exp-rows-scroll,.exp-doc-scroll,.exp-row-scroll,.modal-body,.ta-wrap,.csel-list")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    baseBlur = parseFloat(ov ? getComputedStyle(ov).getPropertyValue("--modal-blur") : "") || 12;
    startY = e.clientY; dy = 0; active = true; pid = e.pointerId;
    m.style.transition = "none";
    m.style.transformOrigin = "50% 0%";
    if (m.setPointerCapture) { try { m.setPointerCapture(pid); } catch (err) {} }
  });
  m.addEventListener("pointermove", function(e) {
    if (!active) return;
    dy = Math.max(0, e.clientY - startY);
    if (dy <= 0) {
      dy = 0; m.style.transform = ""; m.style.opacity = ""; m.classList.remove("modal-dragging");
      clearOvDrag();
      return;
    }
    if (e.cancelable) e.preventDefault();
    m.classList.add("modal-dragging");
    var prog = Math.min(1, dy / 260);
    m.style.transform = "translateY(" + dy + "px) scale(" + sheetDragScale(dy).toFixed(4) + ")";
    m.style.opacity = String(Math.max(0.18, 1 - prog * 0.82));
    if (ov) {
      ov.style.transition = "none";
      ov.style.opacity = String(Math.max(0.25, 1 - prog * 0.75));
      ov.style.setProperty("--modal-blur", Math.max(0, baseBlur * (1 - prog)).toFixed(2) + "px");
    }
  });
  function endSwipe(e) {
    if (!active) return;
    active = false;
    var d = dy; dy = 0;
    var sh = (typeof modalCtx !== "undefined" && modalCtx) ? modalCtx.sh : null;
    var needsAsk = false;
    if (typeof expCtx !== "undefined" && expCtx.mode === "row") needsAsk = false;
    else if (sh === "Expenses") needsAsk = !!cardDirty;
    else if (sh === "Buy") needsAsk = !!(typeof buyCtx !== "undefined" && buyCtx.mode !== "item" && cardDirty);
    else needsAsk = !!(sh && cardDirty);
    if (d > 100) {
      suppressClickUntil = Date.now() + 400;
      if (needsAsk) {
        m.style.transition = "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease";
        m.style.transform = ""; m.style.opacity = ""; m.style.transformOrigin = ""; m.classList.remove("modal-dragging");
        clearOvDrag();
        setTimeout(function() { if (m.classList.contains("form-modal")) attemptCloseModal(); }, 140);
      } else {
        m.style.transition = "transform 0.24s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.24s ease";
        m.style.transform = "translateY(" + Math.max(d + 110, 280) + "px) scale(0.86)";
        m.style.opacity = "0";
        m.classList.remove("modal-dragging");
        if (ov) { ov.style.transition = "opacity 0.24s ease"; ov.style.opacity = "0"; ov.style.removeProperty("--modal-blur"); }
        setTimeout(function() {
          if (m.classList.contains("form-modal")) attemptCloseModal();
          if (ov) { ov.style.transition = ""; ov.style.opacity = ""; ov.style.removeProperty("--modal-blur"); }
          if (m) { m.style.transition = ""; m.style.transform = ""; m.style.transformOrigin = ""; m.style.opacity = ""; m.classList.remove("modal-dragging"); }
        }, 230);
      }
    } else {
      m.style.transition = "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease";
      m.style.transform = ""; m.style.opacity = ""; m.style.transformOrigin = "";
      if (ov) { ov.style.transition = "opacity 0.2s ease"; ov.style.opacity = ""; ov.style.removeProperty("--modal-blur"); }
      m.classList.remove("modal-dragging");
      setTimeout(function() {
        if (m && !m.classList.contains("modal-dragging")) {
          m.style.transition = ""; m.style.transform = ""; m.style.transformOrigin = ""; m.style.opacity = "";
          if (ov) { ov.style.transition = ""; ov.style.opacity = ""; }
        }
      }, 300);
    }
  }
  m.addEventListener("pointerup", endSwipe);
  m.addEventListener("pointercancel", endSwipe);
}
function initEdgeGestures() {
  var active = false, mode = "", pid = null, sx = 0, sy = 0, fired = false, lastDx = 0;
  var NAV_ORDER = ["Today", "All", "Notes", "Vacations", "Expenses", "Buy"];
  function modalShown() { var ov = document.getElementById("mOv"); return !!(ov && ov.classList.contains("show")); }
  function askShown() { var a = document.getElementById("askOv"); return !!(a && a.classList.contains("show")); }
  function lockShown() { var l = document.getElementById("lockOverlay"); return !!(l && l.classList.contains("show")); }
  function clearEdgePreview(animate) {
    var ca = document.getElementById("contentArea");
    if (!ca) return;
    if (!ca.dataset.edgePrev) { return; }
    delete ca.dataset.edgePrev;
    if (animate) {
      ca.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease";
      ca.style.transform = "";
      ca.style.opacity = "";
      setTimeout(function() { if (!ca.dataset.edgePrev) { ca.style.transition = ""; ca.style.transform = ""; ca.style.opacity = ""; } }, 240);
    } else {
      ca.style.transition = "none";
      ca.style.transform = "";
      ca.style.opacity = "";
      setTimeout(function() { if (!ca.dataset.edgePrev) ca.style.transition = ""; }, 30);
    }
  }
  function showEdgePreview(dx, w) {
    var ca = document.getElementById("contentArea");
    if (!ca) return;
    var maxShift = w * 0.42;
    var shift = mode === "next" ? Math.max(-maxShift, Math.min(0, dx)) * 0.42 : Math.max(0, Math.min(maxShift, dx)) * 0.42;
    ca.dataset.edgePrev = "1";
    ca.style.transition = "none";
    ca.style.transform = "translateX(" + shift.toFixed(1) + "px)";
    ca.style.opacity = String(Math.max(0.72, 1 - Math.abs(shift) / Math.max(1, w) * 0.55));
  }
  function reset() { active = false; pid = null; fired = false; lastDx = 0; edgeNavPid = null; edgeBackPid = null; clearEdgePreview(true); }
  function resetBackDrag() {
    var m = document.getElementById("mSheet"), ov = document.getElementById("mOv");
    if (!m) return;
    if (m.classList.contains("modal-dragging") || m.style.transform) {
      m.style.transition = "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)";
      m.classList.remove("modal-dragging");
      m.style.transform = "";
      m.style.transformOrigin = "";
      setTimeout(function() { if (m.style.transform === "") { m.style.transition = ""; m.style.transformOrigin = ""; } }, 300);
    }
    if (ov) ov.style.removeProperty("--modal-blur");
  }
  function finishBackDrag() {
    var dx = lastDx, m = document.getElementById("mSheet"), ov = document.getElementById("mOv");
    reset();
    if (dx >= EDGE_NAV_DIST) {
      suppressClickUntil = Date.now() + 450;
      if (m) { m.style.transition = ""; m.style.transform = ""; m.style.transformOrigin = ""; m.classList.remove("modal-dragging"); }
      if (ov) ov.style.removeProperty("--modal-blur");
      attemptCloseModal();
    } else {
      if (dx > 8) suppressClickUntil = Date.now() + 300;
      resetBackDrag();
    }
  }
  document.addEventListener("pointerdown", function(e) {
    if (active) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (lockShown() || askShown()) return;
    edgeNavPid = null; edgeBackPid = null;
    var w = window.innerWidth || document.documentElement.clientWidth || 0, x = e.clientX;
    if (modalShown()) {
      var advOpen = !!document.querySelector("#advPanel.open");
      if (x <= EDGE_ZONE) {
        mode = advOpen ? "advBack" : "back"; active = true; pid = e.pointerId; sx = x; sy = e.clientY; fired = false; lastDx = 0;
        edgeBackPid = pid;
      } else if (x >= w - EDGE_ZONE && !advOpen && document.getElementById("advPanel")) {
        mode = "toAdv"; active = true; pid = e.pointerId; sx = x; sy = e.clientY; fired = false; lastDx = 0;
        edgeBackPid = pid;
      }
      return;
    }
    if (document.body.classList.contains("modal-open") || document.body.classList.contains("form-open") || document.body.classList.contains("kb-open")) return;
    if (e.target && e.target.closest && e.target.closest(".active-filters, .dock, .page-picker, .csel-list, .desc-menu, .inline-sugg, .stats-filters")) return;
    if (currentTab === "Settings" || NAV_ORDER.indexOf(currentTab) === -1) return;
    var pp = document.getElementById("pagePicker"); if (pp && pp.classList.contains("show")) return;
    if (x <= EDGE_ZONE) mode = "prev";
    else if (x >= w - EDGE_ZONE) mode = "next";
    else return;
    active = true; pid = e.pointerId; sx = x; sy = e.clientY; fired = false; lastDx = 0;
    edgeNavPid = pid;
  }, true);
  document.addEventListener("pointermove", function(e) {
    if (!active || e.pointerId !== pid) return;
    if (document.body.classList.contains("tcal-dragging")) { reset(); return; }
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx) * 0.9) {
      if (mode === "back") resetBackDrag();
      reset(); return;
    }
    if (Math.abs(dx) > Math.abs(dy)) window.__mdTouchAxis = "h";
    if (mode === "back") {
      if (dx < -12) { resetBackDrag(); reset(); return; }
      if (dx <= 0) return;
      if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      lastDx = dx;
      var m = document.getElementById("mSheet"), ov = document.getElementById("mOv");
      if (m) {
        m.style.transition = "none";
        m.style.transformOrigin = "0% 50%";
        m.classList.add("modal-dragging");
        m.style.transform = "translateX(" + dx + "px) scale(" + sheetDragScale(dx).toFixed(4) + ")";
      }
      if (ov) ov.style.removeProperty("--modal-blur");
      return;
    }
    if (mode === "toAdv") {
      if (dx > 12) { resetBackDrag(); reset(); return; }
      if (dx >= 0) return;
      if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      lastDx = dx;
      var mAdv = document.getElementById("mSheet");
      if (mAdv) {
        mAdv.style.transition = "none";
        mAdv.style.transformOrigin = "100% 50%";
        mAdv.classList.add("modal-dragging");
        mAdv.style.transform = "translateX(" + dx + "px) scale(" + sheetDragScale(dx).toFixed(4) + ")";
      }
      return;
    }
    if (mode === "advBack") {
      if (dx < -12) { resetBackDrag(); reset(); return; }
      if (dx <= 0) return;
      if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      lastDx = dx;
      var mAdb = document.getElementById("mSheet");
      if (mAdb) {
        mAdb.style.transition = "none";
        mAdb.style.transformOrigin = "0% 50%";
        mAdb.classList.add("modal-dragging");
        mAdb.style.transform = "translateX(" + dx + "px) scale(" + sheetDragScale(dx).toFixed(4) + ")";
      }
      return;
    }
    if (mode === "prev") { if (dx < -12) { reset(); return; } }
    else if (mode === "next") { if (dx > 12) { reset(); return; } }
    var __w = window.innerWidth || document.documentElement.clientWidth || 0;
    if ((mode === "prev" && dx > 0) || (mode === "next" && dx < 0)) showEdgePreview(dx, __w);
    if (Math.abs(dx) >= 12) { if (e.cancelable) { try { e.preventDefault(); } catch (err) {} } }
    var passed = (mode === "next") ? (dx <= -EDGE_NAV_DIST) : (dx >= EDGE_NAV_DIST);
    if (!fired && passed && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (window.__mdDayBack && currentTab === window.__mdDayBack.tab) {
        fired = true; clearEdgePreview(false); reset(); suppressClickUntil = Date.now() + 450; closeAllSwipes();
        todayCalBackToSchedule(); return;
      }
      var i = NAV_ORDER.indexOf(currentTab);
      var ni = i + (mode === "next" ? 1 : -1);
      if (i === -1 || ni < 0 || ni >= NAV_ORDER.length) { reset(); return; }
      var navDir = mode === "next" ? 1 : -1;
      fired = true;
      clearEdgePreview(false);
      reset();
      suppressClickUntil = Date.now() + 450;
      closeAllSwipes();
      switchTab(NAV_ORDER[ni], undefined, { dir: navDir });
    }
  }, { capture: true, passive: false });
  document.addEventListener("pointerup", function(e) {
    if (active && (pid === null || e.pointerId === pid)) {
      if (mode === "toAdv") {
      var dAdv = lastDx; reset();
      if (dAdv <= -EDGE_NAV_DIST) { suppressClickUntil = Date.now() + 400; toggleAdvPanel(true); }
      else resetBackDrag();
      return;
    }
    if (mode === "advBack") {
      var dAdvB = lastDx; reset();
      if (dAdvB >= EDGE_NAV_DIST) { suppressClickUntil = Date.now() + 400; toggleAdvPanel(false); }
      else resetBackDrag();
      return;
    }
    if (mode === "back") { finishBackDrag(); return; }
      reset();
    }
    else if (edgeNavPid !== null && e.pointerId === edgeNavPid) { edgeNavPid = null; }
    else if (edgeBackPid !== null && e.pointerId === edgeBackPid) { edgeBackPid = null; }
  }, true);
  document.addEventListener("pointercancel", function(e) {
    if (active && (pid === null || e.pointerId === pid)) {
      if (mode === "back" || mode === "toAdv" || mode === "advBack") { resetBackDrag(); reset(); return; }
      reset();
    }
    else if (edgeNavPid !== null && e.pointerId === edgeNavPid) edgeNavPid = null;
    else if (edgeBackPid !== null && e.pointerId === edgeBackPid) edgeBackPid = null;
  }, true);
}
function initViewport() {
  var rafId = 0, heavyPending = false;
  var upd = function() {
    updateHeaderHeight(); syncListModalScroll(); positionAdvPanel();
    if (typeof updateExpRowsFades === "function") updateExpRowsFades();
    if (typeof fitLockScale === "function") fitLockScale();
    if (document.body.classList.contains("modal-open")) {
      var sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      if (sbw > 0 && document.body.style.paddingRight) { document.documentElement.style.setProperty("--sbw", sbw + "px"); document.body.style.paddingRight = sbw + "px"; }
    }
  };
  var scheduleHeavy = function() {
    heavyPending = true;
    if (rafId) return;
    rafId = requestAnimationFrame(function() {
      rafId = 0; updateViewportVars();
      if (heavyPending) { heavyPending = false; upd(); }
    });
  };
  var scheduleVars = function() {
    if (rafId) return;
    rafId = requestAnimationFrame(function() { rafId = 0; updateViewportVars(); });
  };
  window.addEventListener("resize", scheduleHeavy);
  window.addEventListener("orientationchange", function() { setTimeout(scheduleHeavy, 160); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleHeavy);
    window.visualViewport.addEventListener("scroll", scheduleVars);
  }
  var si = document.getElementById("searchIn");
  if (si) {
    si.addEventListener("focus", function() { document.body.classList.remove("search-focused"); setTimeout(scheduleHeavy, 120); setTimeout(function() { if (typeof updateViewportVars === "function") updateViewportVars(); }, 0); });
    si.addEventListener("blur", function() { document.body.classList.remove("search-focused"); setTimeout(function() { if (typeof updateViewportVars === "function") updateViewportVars(); }, 0); });
    si.addEventListener("keydown", function(e) {
      if (e.key === "Enter" || e.keyCode === 13) {
        e.preventDefault(); try { si.blur(); } catch (err) {}
        updateViewportVars();
      }
    });
  }
  function onFocusDelta(e) {
    if (e.type === "focusout") {
      setTimeout(scheduleHeavy, 80); setTimeout(scheduleHeavy, 420); setTimeout(scheduleHeavy, 900);
    } else if (e.target && e.target.matches && e.target.matches("input,textarea,select")) {
      setTimeout(scheduleHeavy, 120); setTimeout(scheduleHeavy, 420);
    }
  }
  document.addEventListener("focusin", onFocusDelta);
  document.addEventListener("focusout", onFocusDelta);
  document.addEventListener("focusin", function(e) {
    if (e.target && e.target.id === "er_desc") {
      document.body.classList.add("quick-input-active");
      syncQuickInputVeil();
      setTimeout(syncQuickInputVeil, 60);
    }
  });
  document.addEventListener("focusout", function(e) {
    if (e.target && e.target.id === "er_desc") {
      setTimeout(function() {
        if (!document.activeElement || document.activeElement.id !== "er_desc") document.body.classList.remove("quick-input-active");
      }, 0);
    }
  });
  document.addEventListener("scroll", function(e) {
    if (document.body.classList.contains("quick-input-active") && e.target && e.target.classList && e.target.classList.contains("exp-row-scroll")) syncQuickInputVeil();
  }, true);
  document.addEventListener("visibilitychange", function() { if (!document.hidden) setTimeout(scheduleHeavy, 60); });
  updateViewportVars(); upd();
}
function initStackTilt() {
  if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var active = null, raf = 0, px = 0, py = 0;
  function clearStack(el) {
    if (!el) return;
    el.style.removeProperty("--tilt-x");
    el.style.removeProperty("--tilt-y");
    el.style.removeProperty("--tilt-r");
  }
  function applyTilt() {
    raf = 0;
    if (!active) return;
    if (!active.isConnected) { active = null; return; }
    var r = active.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = Math.max(-1, Math.min(1, (px - (r.left + r.width / 2)) / (r.width / 2)));
    var ny = Math.max(-1, Math.min(1, (py - (r.top + r.height / 2)) / (r.height / 2)));
    active.style.setProperty("--tilt-x", (nx * 2.2).toFixed(2) + "px");
    active.style.setProperty("--tilt-y", (ny * 1.2).toFixed(2) + "px");
    active.style.setProperty("--tilt-r", (nx * 0.7).toFixed(2) + "deg");
  }
  document.addEventListener("pointermove", function(e) {
    if (e.pointerType === "touch") return;
    var st = e.target && e.target.closest ? e.target.closest(".card-stack.collapsed") : null;
    if (st !== active) { clearStack(active); active = st; }
    if (!active) return;
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(applyTilt);
  }, { passive: true });
  window.addEventListener("blur", function() { clearStack(active); active = null; });
}
function initFabMagnet() {
  var fab = document.getElementById("fabBtn");
  if (!fab) return;
  if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var raf = 0, tx = 0, ty = 0;
  function apply() {
    raf = 0;
    fab.style.setProperty("--fab-x", tx.toFixed(2) + "px");
    fab.style.setProperty("--fab-y", ty.toFixed(2) + "px");
  }
  fab.addEventListener("pointermove", function(e) {
    if (e.pointerType === "touch") return;
    var r = fab.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    tx = Math.max(-5.5, Math.min(5.5, dx * 0.16));
    ty = Math.max(-5.5, Math.min(5.5, dy * 0.16));
    fab.classList.add("fab-tracking");
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  fab.addEventListener("pointerleave", function() {
    tx = 0; ty = 0;
    fab.classList.remove("fab-tracking");
    if (!raf) raf = requestAnimationFrame(apply);
  });
}
function initKbDockScroll() {
  var dock = document.getElementById("dock"); if (!dock) return;
  var sy = 0, startTop = 0, active = false, moved = false;
  function host() { return document.querySelector("#mainApp .app-wrap"); }
  dock.addEventListener("touchstart", function(e) {
    if (!document.body.classList.contains("kb-list")) return;
    if (!e.touches || e.touches.length !== 1) return;
    var h = host(); if (!h) return;
    sy = e.touches[0].clientY; startTop = h.scrollTop; active = true; moved = false;
  }, { passive: true });
  dock.addEventListener("touchmove", function(e) {
    if (!active || !e.touches || !e.touches.length) return;
    if (!document.body.classList.contains("kb-list")) { active = false; return; }
    var h = host(); if (!h) return;
    var dy = e.touches[0].clientY - sy;
    if (!moved && Math.abs(dy) < 8) return;
    moved = true;
    if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
    h.scrollTop = startTop - dy;
  }, { passive: false });
  function finish() { active = false; moved = false; }
  dock.addEventListener("touchend", finish, { passive: true });
  dock.addEventListener("touchcancel", finish, { passive: true });
}
function initDockSwipe() {
  var dock = document.getElementById("dock"); if (!dock) return;
  var sx = 0, sy = 0, tracking = false, pid = null;
  var order = ["Today", "All", "Notes", "Vacations", "Expenses", "Buy"];
  function start(e) {
    if (document.body.classList.contains("modal-open") || document.body.classList.contains("kb-open") || document.body.classList.contains("pp-open")) return;
    if (currentTab === "Settings") return;
    if (e.touches && e.touches.length !== 1) return;
    var t = e.target; if (t && t.closest && t.closest("input, textarea")) return;
    var p = e.touches ? e.touches[0] : e;
    sx = p.clientX; sy = p.clientY; tracking = true; pid = e.pointerId || 1;
  }
  function move(e) {
    if (!tracking) return;
    var p = e.touches ? e.touches[0] : e;
    var dx = p.clientX - sx, dy = p.clientY - sy;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) window.__mdTouchAxis = "h";
  }
  function end(e) {
    if (!tracking) return;
    tracking = false;
    var p = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || e;
    var dx = (p.clientX || 0) - sx, dy = (p.clientY || 0) - sy;
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      var i = order.indexOf(currentTab); if (i === -1) return;
      var ni = i + (dx < 0 ? 1 : -1);
      if (ni < 0 || ni >= order.length) return;
      suppressClickUntil = Date.now() + 400;
      closeAllSwipes(); closePageChooser(); switchTab(order[ni]);
    }
  }
  dock.addEventListener("touchstart", start, { passive: true });
  dock.addEventListener("touchmove", move, { passive: true });
  dock.addEventListener("touchend", end, { passive: true });
  dock.addEventListener("touchcancel", function() { tracking = false; }, { passive: true });
}
function trackAppVisit() {
  try {
    var info = mdVisitInfo();
    var dayChanged = !!(window.__mdVisitDay && window.__mdVisitDay !== info.todayKey);
    window.__mdVisitDay = info.todayKey;
    if (dayChanged && currentTab === "Today" && !document.body.classList.contains("form-open")) renderCurrentTab();
  } catch (e) {}
}
(function startApp() {
  try { if (window.history && "scrollRestoration" in window.history) window.history.scrollRestoration = "manual"; } catch (e) {}
  try { window.scrollTo(0, 0); } catch (e) {}
  window.addEventListener("load", function() { try { window.scrollTo(0, 0); } catch (e) {} });
  window.addEventListener("pageshow", function() { try { window.scrollTo(0, 0); } catch (e) {} trackAppVisit(); });
  window.addEventListener("focus", function() { trackAppVisit(); });
  document.addEventListener("visibilitychange", function() { if (!document.hidden) trackAppVisit(); });
  setInterval(function() { if (!document.hidden) trackAppVisit(); }, 60000);
  applyThemeDynamic(false);
  if (typeof updateReminderBadge === "function") updateReminderBadge();
  var sp = document.getElementById("splash");
  window.__initialSyncPending = true;
  trackAppVisit();
  renderCurrentTab();
  syncTabUI(currentTab);
  initLockScreen();
  if (typeof consumeReminderParam === "function") consumeReminderParam();
  if (typeof handleLaunchParams === "function") handleLaunchParams();
  startSyncLoop();
  if (appSettings.pushEnabled && typeof schedulePushSync === "function") schedulePushSync();
  initViewport();
  initPullRefresh();
  initStickyFade();
  initModalSwipe();
  initEdgeGestures();
  initDockSwipe();
  initKbDockScroll();
  initStackTilt();
  initFabMagnet();
  if (typeof animateCounters === "function") { try { animateCounters(document.getElementById("contentArea")); } catch (e) {} }
  setTimeout(function() {
    document.getElementById("mainApp").classList.add("revealed");
    if (sp) {
      sp.classList.add("dissolve");
      setTimeout(function() { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 1000);
    }
  }, 900);
  function runDeferredStartup() {
    if (typeof consumePushMarks === "function") {
      Promise.resolve(consumePushMarks()).then(function() {
        if (typeof checkDueReminders === "function") checkDueReminders();
      }, function() {
        if (typeof checkDueReminders === "function") checkDueReminders();
      });
    } else if (typeof checkDueReminders === "function") {
      checkDueReminders();
    }
    if (typeof syncSheetData === "function") syncSheetData(false);
  }
  if (typeof mdAfterUnlock === "function") mdAfterUnlock(runDeferredStartup);
  else runDeferredStartup();
})();
