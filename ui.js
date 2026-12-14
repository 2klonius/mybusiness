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
function renderQuickBar() {
  var qb = document.getElementById("quickBar");
  if (currentTab !== "All") { qb.innerHTML = ""; return; }
  var ovCnt = 0, tdCnt = 0;
  (appData.All || []).forEach(function(it) {
    if (!isTaskActive(it)) return;
    var st = getTaskDayState(it);
    if (st === "overdue") ovCnt++;
    else if (st === "today") tdCnt++;
  });
  if (quickFilter === "overdue" && ovCnt === 0) quickFilter = "";
  if (quickFilter === "today" && tdCnt === 0) quickFilter = "";
  var html = "";
  if (ovCnt > 0) html += '<button type="button" class="q-chip ' + (quickFilter === "overdue" ? "active" : "") + '" onclick="toggleQuickFilter(\'overdue\')">🔥 Просрочено <span class="q-cnt">' + ovCnt + '</span></button>';
  if (tdCnt > 0) html += '<button type="button" class="q-chip ' + (quickFilter === "today" ? "active" : "") + '" onclick="toggleQuickFilter(\'today\')">📅 Сегодня <span class="q-cnt">' + tdCnt + '</span></button>';
  qb.innerHTML = html;
}
function animateListChange(mutator) {
  var area = document.getElementById("contentArea");
  if (!area || currentTab === "Settings") { mutator(); return; }
  var prev = {};
  area.querySelectorAll(".sw-wrap[data-uid]").forEach(function(el) {
    prev[el.dataset.uid] = el.getBoundingClientRect();
  });
  mutator();
  requestAnimationFrame(function() {
    area.querySelectorAll(".sw-wrap[data-uid]").forEach(function(el) {
      var oldR = prev[el.dataset.uid], newR = el.getBoundingClientRect();
      if (oldR) {
        var dx = oldR.left - newR.left, dy = oldR.top - newR.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.style.transition = "none";
          el.style.transform = "translate(" + dx + "px," + dy + "px)";
          void el.offsetWidth;
          el.style.transition = "transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)";
          el.style.transform = "";
        }
      } else {
        el.style.opacity = "0"; el.style.transform = "scale(0.95)";
        void el.offsetWidth;
        el.style.transition = "opacity 0.28s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.opacity = "1"; el.style.transform = "";
      }
    });
  });
}
function animateRemoveTargets(targets, after) {
  var wraps = [];
  targets.forEach(function(i) {
    var el = document.querySelector('.sw-wrap[data-tab="' + currentTab + '"][data-idx="' + i + '"]');
    if (el && wraps.indexOf(el) === -1) wraps.push(el);
  });
  if (!wraps.length) { after(); return; }
  wraps.forEach(function(el) {
    var h = el.getBoundingClientRect().height;
    el.style.height = h + "px";
    el.classList.add("removing");
    requestAnimationFrame(function() {
      el.style.height = "0px";
      el.style.opacity = "0";
      el.style.transform = "translateX(" + (el.classList.contains("sw-open-l") ? "-42px" : "42px") + ") scale(0.93)";
    });
  });
  setTimeout(after, 330);
}
function toggleQuickFilter(code) {
  animateListChange(function() { quickFilter = (quickFilter === code) ? "" : code; renderCurrentTab(); });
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
  var da = parseRuDate(raw), db = parseRuDate(v);
  if (da && db) return node.op === "gt" ? da > db : da < db;
  return node.op === "gt" ? a > b : a < b;
}
function compareRows(a, b, rules) {
  var prMap = { "Высокий": 1, "Средний": 2, "Низкий": 3 };
  for (var i = 0; i < rules.length; i++) {
    var f = rules[i].field, dir = rules[i].dir === "desc" ? -1 : 1, va = a[f], vb = b[f];
    if (f === "Приоритет") { var pa = prMap[va] || 9, pb = prMap[vb] || 9; if (pa !== pb) return (pa - pb) * dir; continue; }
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
  animateListChange(function() { renderCurrentTab(); });
}
function clearSearch() {
  document.getElementById("searchIn").value = ""; searchQuery = "";
  document.getElementById("searchClr").style.display = "none";
  animateListChange(function() { renderCurrentTab(); });
}
function syncTabUI(tab) {
  var titles = { All: "Дела", Notes: "Блокнот", Vacations: "Отпуска", Settings: "Меню" };
  document.getElementById("pageTitle").textContent = titles[tab] || "Дела";
  var isSet = tab === "Settings";
  var dock = document.getElementById("dock"); if (dock) dock.classList.toggle("settings-mode", isSet);
  document.getElementById("btnSort").style.display = isSet ? "none" : "inline-flex";
  document.getElementById("btnFilt").style.display = isSet ? "none" : "inline-flex";
  document.querySelectorAll(".pp-item").forEach(function(b) { b.classList.toggle("active", b.dataset.tab === tab); });
}
function togglePageChooser(ev) {
  if (ev) ev.stopPropagation();
  var p = document.getElementById("pagePicker");
  var show = !p.classList.contains("show");
  document.querySelectorAll(".pp-item").forEach(function(b) { b.classList.toggle("active", b.dataset.tab === currentTab); });
  p.classList.toggle("show", show);
}
function closePageChooser() { var p = document.getElementById("pagePicker"); if (p) p.classList.remove("show"); }
function pickPage(tab, idx) { closePageChooser(); switchTab(tab, idx); }
function switchTab(tab, idx) {
  closePageChooser();
  if (currentTab === tab) return;
  currentTab = tab; clearSelection();
  if (tab !== "All") quickFilter = "";
  syncTabUI(tab);
  var area = document.getElementById("contentArea");
  area.classList.add("fade-out");
  setTimeout(function() {
    renderCurrentTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(function() { area.classList.remove("fade-out"); });
  }, 160);
}
function toggleGroupCollapse(key, hdrEl) {
  if (collapsedGroups.has(key)) collapsedGroups.delete(key); else collapsedGroups.add(key);
  if (hdrEl && hdrEl.nextElementSibling && hdrEl.nextElementSibling.classList.contains("grp-body")) {
    hdrEl.classList.toggle("collapsed");
    hdrEl.nextElementSibling.classList.toggle("collapsed");
  } else { renderCurrentTab(); }
}
function renderCurrentTab() {
  renderQuickBar();
  var area = document.getElementById("contentArea");
  if (currentTab === "Settings") { renderSettings(area); return; }
  var raw = appData[currentTab] || [], list = [];
  for (var i = 0; i < raw.length; i++) {
    var it = raw[i]; if (it.Удалена) continue;
    if (currentTab === "All" && quickFilter && (!isTaskActive(it) || getTaskDayState(it) !== quickFilter)) continue;
    if (!evalFilterNode(filterTree[currentTab], it)) continue;
    if (searchQuery && Object.values(it).join(" ").toLowerCase().indexOf(searchQuery) === -1) continue;
    list.push(Object.assign({ _i: i }, it));
  }
  list.sort(function(a, b) { return compareRows(a, b, sortRules[currentTab] || []); });
  if (!list.length) {
    area.innerHTML = '<div class="empty"><div>Список пуст</div><button type="button" class="btn btn-sec" onclick="document.getElementById(\'xlsIn\').click()">📂 Загрузить файл Excel</button></div>';
    return;
  }
  if (currentTab === "All") {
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
      var emp = (it.Исполнитель || "Без исполнителя").trim();
      if (!groups[gk].emps[emp]) { groups[gk].emps[emp] = []; groups[gk].eOrder.push(emp); }
      groups[gk].emps[emp].push(it);
    });
    gOrder.sort(function(a, b) { return groups[a].order - groups[b].order; });
    var de = (appSettings.defEmp || "").trim();
    area.innerHTML = gOrder.map(function(gk) {
      var g = groups[gk], dCol = collapsedGroups.has("d:" + gk);
      g.eOrder.sort(function(a, b) { if (de && a === de) return -1; if (de && b === de) return 1; return a.localeCompare(b, "ru"); });
      var empHtml = g.eOrder.map(function(emp) {
        var ek = "e:" + gk + ":" + emp, eCol = collapsedGroups.has(ek);
        var cards = '<div class="grp-body ' + (eCol ? "collapsed" : "") + '"><div class="grp-body-in"><div class="grid">' + g.emps[emp].map(cardTask).join("") + '</div></div></div>';
        return '<div class="grp-emp ' + (eCol ? "collapsed" : "") + '" onclick="toggleGroupCollapse(\'' + esc(ek).replace(/'/g, "\\'") + '\',this)"><span>' + esc(emp) + '</span></div>' + cards;
      }).join("");
      return '<div class="grp-date ' + (gk === "overdue" ? "overdue " : "") + (dCol ? "collapsed" : "") + '" onclick="toggleGroupCollapse(\'d:' + gk + '\',this)"><span class="grp-date-title">' + esc(g.label) + '</span></div><div class="grp-body ' + (dCol ? "collapsed" : "") + '"><div class="grp-body-in">' + empHtml + '</div></div>';
    }).join("");
  } else if (currentTab === "Notes") area.innerHTML = '<div class="grid">' + list.map(cardNote).join("") + '</div>';
  else if (currentTab === "Vacations") area.innerHTML = '<div class="grid">' + list.map(cardVac).join("") + '</div>';
  bindCards();
}
var SW_ICONS = {
  postpone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
  resched: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  cancel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  done: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  delNote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  toTask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>'
};
var SW_LABELS = { postpone: "Отложить", resched: "Перенести", cancel: "Отменить", done: "Выполнить", delNote: "Удалить", toTask: "В дела", approveVac: "Утвердить", cancelVac: "Отменить" };
function swBtn(act, idx, cls, edge, icoKey) {
  var lbl = SW_LABELS[icoKey] || "";
  return '<button type="button" class="sw-btn ' + cls + '"' + (edge ? ' data-edge="' + edge + '"' : '') + ' tabindex="-1" aria-label="' + lbl + '" onclick="execSwipe(\'' + act + '\',' + idx + ',event)"><span class="sw-circle">' + SW_ICONS[icoKey] + '</span><span class="sw-lbl">' + lbl + '</span></button>';
}
function wrapSwipe(innerHtml, tab, idx, isDone, isSel, extraCls) {
  var lAct = "", rAct = "";
  if (tab === "All") {
    lAct = swBtn("resched", idx, "sw-blu", "", "resched") + swBtn("postpone", idx, "sw-amb", "left", "postpone");
    rAct = swBtn("done", idx, "sw-grn", "right", "done") + swBtn("cancel", idx, "sw-red", "", "cancel");
  } else if (tab === "Notes") {
    lAct = swBtn("delNote", idx, "sw-red", "left", "delNote");
    rAct = swBtn("toTask", idx, "sw-blu", "right", "toTask");
  } else if (tab === "Vacations") {
    lAct = swBtn("approveVac", idx, "sw-grn", "left", "approveVac");
    rAct = swBtn("cancelVac", idx, "sw-red", "right", "cancelVac");
  }
  var cls = "card " + (extraCls || "") + (isDone ? " done" : "") + (isSel ? " selected" : "");
  var uid = (appData[tab] && appData[tab][idx] && appData[tab][idx].Идентификатор) || (tab + "_" + idx);
  return '<div class="sw-wrap" data-tab="' + tab + '" data-idx="' + idx + '" data-uid="' + esc(uid) + '"><div class="sw-actions sw-left">' + rAct + '</div><div class="sw-actions sw-right">' + lAct + '</div><div class="' + cls + '">' + innerHtml + '</div></div>';
}
function cardTask(it) {
  var done = it.СтатусДела === "Выполнено" || it.СтатусДела === "Отменено";
  var pCls = it.Приоритет === "Высокий" ? "prio-high" : it.Приоритет === "Низкий" ? "prio-low" : "prio-mid";
  var sc = it.СтатусДела === "Выполнено" ? "c-grn" : it.СтатусДела === "В работе" ? "c-blu" : it.СтатусДела === "Отменено" ? "c-red" : "c-gry";
  var p = '<span class="pill c-red">' + fmtDate(it.ДатаВыполнения, true) + '</span>';
  if (it.Категория) p += '<span class="pill c-amb">' + esc(it.Категория) + '</span>';
  p += '<span class="pill ' + sc + '">' + esc(it.СтатусДела || "Не начато") + '</span>';
  return wrapSwipe('<div class="card-top"><div class="card-title">' + linkify(it.ТекстДела || "Без названия") + '</div></div><div class="pills">' + p + '</div>', "All", it._i, done, selectedSet.has(it._i), pCls);
}
function cardNote(it) {
  var dtPill = '<div class="pills"><span class="pill c-gry">' + fmtDate(it.Период, true) + '</span></div>';
  return wrapSwipe('<div class="note-txt">' + linkify(it.ТекстЗаписи || "") + '</div>' + dtPill, "Notes", it._i, false, selectedSet.has(it._i), "");
}
function cardVac(it) {
  var sc = it.Статус === "Утвержден" ? "c-grn" : it.Статус === "На согласовании" ? "c-amb" : it.Статус === "Отменен" ? "c-red" : "c-gry";
  var cm = it.Комментарий ? '<div style="font-size:14.5px;color:var(--muted)">' + linkify(it.Комментарий) + '</div>' : '';
  return wrapSwipe('<div class="card-top"><div class="card-title">' + esc(it.Сотрудник || "Без сотрудника") + '</div><span class="pill ' + sc + '">' + esc(it.Статус || "Черновик") + '</span></div>' + cm + '<div class="pills"><span class="pill c-red">' + fmtDate(it.ДатаНачала) + '</span><span class="pill c-red">' + fmtDate(it.ДатаОкончания) + '</span><span class="pill c-blu">' + (it.КоличествоДней || 0) + ' дн.</span></div>', "Vacations", it._i, it.Статус === "Отменен", selectedSet.has(it._i), "");
}
function updateSelBar() {
  var bar = document.getElementById("selBar"), hdr = document.getElementById("appHdr");
  if (selectedSet.size > 0) {
    document.getElementById("selCount").textContent = "Выбрано: " + selectedSet.size;
    bar.classList.add("show");
    if (hdr) hdr.classList.add("has-sel");
  } else {
    bar.classList.remove("show");
    if (hdr) hdr.classList.remove("has-sel");
  }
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
function closeAllSwipes(exceptWrap) {
  document.querySelectorAll(".sw-wrap").forEach(function(w) {
    if (w !== exceptWrap && w._resetOffset) w._resetOffset();
  });
}
function bindCards() {
  document.querySelectorAll(".sw-wrap").forEach(function(wrap) {
    var card = wrap.querySelector(".card"), tab = wrap.dataset.tab, idx = Number(wrap.dataset.idx);
    var edgeL = wrap.querySelector('[data-edge="left"]'), edgeR = wrap.querySelector('[data-edge="right"]');
    var leftAct = wrap.querySelector(".sw-left"), rightAct = wrap.querySelector(".sw-right");
    var openShift = tab === "All" ? 152 : 84;
    var sx = 0, sy = 0, dx = 0, baseOffset = 0, lockDir = 0, swipeSide = 0, dragging = false, lpTimer = null, lpFired = false, hotAction = "";
    function setCardOffset(off) {
      baseOffset = off; card.style.transform = "translateX(" + off + "px)";
      wrap.classList.toggle("sw-open-r", off > 8); wrap.classList.toggle("sw-open-l", off < -8);
    }
    function clearHot() {
      hotAction = "";
      if (edgeL) { edgeL.classList.remove("sw-hot"); edgeL.style.removeProperty("--hot-w"); }
      if (edgeR) { edgeR.classList.remove("sw-hot"); edgeR.style.removeProperty("--hot-w"); }
      if (leftAct) { leftAct.classList.remove("edge-hot"); leftAct.style.removeProperty("--hot-w"); }
      if (rightAct) { rightAct.classList.remove("edge-hot"); rightAct.style.removeProperty("--hot-w"); }
    }
    function setHot(side, action, amount) {
      var btn = side < 0 ? edgeL : edgeR;
      var actCont = side < 0 ? rightAct : leftAct;
      if (!btn || !actCont) return;
      if (hotAction !== action) {
        clearHot(); hotAction = action;
        btn.classList.add("sw-hot"); actCont.classList.add("edge-hot");
      }
      var w = Math.max(60, Math.min(amount, wrap.offsetWidth - 24));
      btn.style.setProperty("--hot-w", w + "px");
    }
    wrap._resetOffset = function() {
      clearTimeout(lpTimer); clearHot();
      if (baseOffset !== 0) {
        card.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
        setCardOffset(0);
      }
    };
    card.addEventListener("pointerdown", function(e) {
      if (e.target.tagName === "A" || e.target.closest(".sw-btn")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      closeAllSwipes(wrap);
      sx = e.clientX; sy = e.clientY; dx = baseOffset; dragging = false; lpFired = false; clearHot();
      lockDir = baseOffset > 0 ? 1 : (baseOffset < 0 ? -1 : 0);
      swipeSide = lockDir;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(function() {
        if (baseOffset !== 0 || dragging) return;
        lpFired = true;
        if (navigator.vibrate) navigator.vibrate(25);
        toggleSelectIdx(idx, card);
        if (window.getSelection) { try { window.getSelection().removeAllRanges(); } catch (err) {} }
      }, 480);
    });
    card.addEventListener("pointermove", function(e) {
      if (sx === 0 && sy === 0) return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!dragging && (Math.abs(mx) > 10 || Math.abs(my) > 10)) clearTimeout(lpTimer);
      if (!dragging && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.15) {
        dragging = true; clearTimeout(lpTimer);
        card.style.transition = "none";
        if (swipeSide === 0) swipeSide = mx > 0 ? 1 : -1;
      }
      if (dragging) {
        if (e.cancelable) e.preventDefault();
        var rawNext = baseOffset + mx;
        if (swipeSide === 1 && rawNext < 0) rawNext = 0;
        if (swipeSide === -1 && rawNext > 0) rawNext = 0;
        var maxDrag = Math.max(openShift, wrap.offsetWidth - 20);
        dx = Math.max(-maxDrag, Math.min(maxDrag, rawNext));
        card.style.transform = "translateX(" + dx + "px)";
        wrap.classList.toggle("sw-open-r", dx > 8); wrap.classList.toggle("sw-open-l", dx < -8);
        var half = wrap.offsetWidth * 0.5;
        if (swipeSide === -1 && rawNext < -half) {
          setHot(-1, tab === "All" ? "postpone" : tab === "Notes" ? "delNote" : "approveVac", Math.abs(dx) - 24);
        } else if (swipeSide === 1 && rawNext > half) {
          setHot(1, tab === "All" ? "done" : tab === "Notes" ? "toTask" : "cancelVac", Math.abs(dx) - 24);
        } else { clearHot(); }
      }
    });
    function endGesture(e) {
      clearTimeout(lpTimer);
      if (dragging) {
        card.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
        if (hotAction) {
          var actToRun = hotAction; clearHot(); setCardOffset(0);
          if (e && e.cancelable) e.preventDefault();
          execSwipe(actToRun, idx);
        } else if (dx <= -42) { clearHot(); setCardOffset(-openShift); }
        else if (dx >= 42) { clearHot(); setCardOffset(openShift); }
        else { clearHot(); setCardOffset(0); }
      } else if (!lpFired && sx !== 0) {
        if (baseOffset !== 0) {
          card.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
          setCardOffset(0);
        } else if (selectedSet.size > 0) toggleSelectIdx(idx, card);
        else {
          if (e) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
          openEdit(tab, idx);
        }
      }
      sx = 0; sy = 0; dragging = false;
    }
    card.addEventListener("pointerup", endGesture);
    card.addEventListener("pointercancel", function() {
      clearTimeout(lpTimer); clearHot(); sx = 0; sy = 0; dragging = false;
      card.style.transition = "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)";
      setCardOffset(0);
    });
    card.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    card.addEventListener("selectstart", function(e) { e.preventDefault(); });
    card.addEventListener("dragstart", function(e) { e.preventDefault(); });
  });
}
function execSwipe(act, idx, ev) {
  if (ev) { ev.stopPropagation(); if (ev.preventDefault) ev.preventDefault(); }
  closeAllSwipes();
  var targets = selectedSet.size > 0 ? Array.from(selectedSet) : [idx];
  if (act === "resched") { openReschedModal(targets); return; }
  var now = getTZNow();
  targets.forEach(function(i) {
    if (act === "postpone") {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      if (now.getHours() >= 12) d.setDate(d.getDate() + 1);
      appData.All[i].ДатаВыполнения = fmtRuDT(d); pushItemToElement("All", appData.All[i], false);
    } else if (act === "done" || act === "cancel") {
      appData.All[i].СтатусДела = act === "done" ? "Выполнено" : "Отменено"; pushItemToElement("All", appData.All[i], false);
    } else if (act === "delNote") {
      appData.Notes[i].Удалена = true; pushItemToElement("Notes", appData.Notes[i], true);
    } else if (act === "toTask") {
      var nt = appData.Notes[i]; nt.Удалена = true; pushItemToElement("Notes", nt, true);
      var task = { Дата: fmtRuDT(now), ДатаВыполнения: fmtRuDT(now), Категория: "Общее", Исполнитель: appSettings.defEmp || "", ТекстДела: String(nt.ТекстЗаписи || "").slice(0, 1000), Приоритет: "Средний", СтатусДела: "Не начато", Идентификатор: genUUID() };
      appData.All.unshift(task); pushItemToElement("All", task, false);
    } else if (act === "approveVac" || act === "cancelVac") {
      appData.Vacations[i].Статус = act === "approveVac" ? "Утвержден" : "Отменен"; pushItemToElement("Vacations", appData.Vacations[i], false);
    }
  });
  var actNames = {
    postpone: "Отложено", done: "Выполнено", cancel: "Отменено",
    delNote: "Удалено", toTask: "Перенесено в дела",
    approveVac: "Утверждено", cancelVac: "Отменено"
  };
  saveSt();
  var isRemoval = act === "done" || act === "cancel" || act === "delNote" || act === "toTask";
  var finish = function() {
    clearSelection();
    if (act === "toTask") {
      currentTab = "All"; quickFilter = ""; syncTabUI("All");
      renderCurrentTab();
      openEdit("All", 0, false);
      showToast("Перенесено в дела — заполните форму");
      return;
    }
    renderCurrentTab();
    showToast((actNames[act] || "Выполнено") + (targets.length > 1 ? " (" + targets.length + ")" : ""));
  };
  if (isRemoval) animateRemoveTargets(targets, finish);
  else animateListChange(finish);
}
var suppressFocusUntil = 0;
document.addEventListener("focusin", function(e) {
  if (Date.now() < suppressFocusUntil && e.target && e.target.closest && e.target.closest("#mSheet")) {
    if (e.target.blur) e.target.blur();
  }
}, true);
function openModalSheet() {
  var ov = document.getElementById("mOv");
  suppressFocusUntil = Date.now() + 450;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  ov.classList.remove("show");
  void ov.offsetWidth;
  ov.classList.add("show");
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
    ov.classList.remove("show");
    setTimeout(function() { if (m && !ov.classList.contains("show")) m.classList.remove("form-modal"); }, 330);
  }
}
function openReschedModal(targets) {
  var now = getTZNow(), today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), btns = "", tStr = esc(JSON.stringify(targets));
  for (var off = 0; off <= 7; off++) {
    if (off === 6) continue;
    var dt = new Date(today0.getTime() + off * 86400000);
    var lbl = off === 0 ? "Сегодня" : off === 1 ? "Завтра" : off === 7 ? "Через неделю" : DAYS_RU[dt.getDay()];
    btns += '<button type="button" class="btn btn-sec" style="justify-content:flex-start" onclick="applyResched(' + tStr + ',\'' + toInD(dt) + '\')">' + lbl + " (" + pad2(dt.getDate()) + "." + pad2(dt.getMonth() + 1) + ')</button>';
  }
  document.getElementById("mSheet").innerHTML = '<div class="m-head"><h2>Перенести дело</h2><button type="button" class="close-round" onclick="closeModal(true)">✕</button></div><div style="display:flex;flex-direction:column;gap:7px">' + btns + '</div><div class="fg"><label>Или выберите дату</label><input type="date" class="fc" id="rs_date" value="' + toInD(today0) + '" /></div><div class="m-foot"><button class="btn btn-pri" onclick="applyResched(' + tStr + ')">Сохранить</button></div>';
  openModalSheet();
}
function applyResched(targets, directVal) {
  var val = directVal || document.getElementById("rs_date").value; if (!val) return;
  var p = val.split("-"), newStr = p[2] + "." + p[1] + "." + p[0] + " 0:00:00";
  targets.forEach(function(i) { appData.All[i].ДатаВыполнения = newStr; pushItemToElement("All", appData.All[i], false); });
  saveSt(); clearSelection(); closeModal(true);
  animateListChange(function() { renderCurrentTab(); });
  showToast("Перенесено" + (targets.length > 1 ? " (" + targets.length + ")" : ""));
}
function getNodeByPath(root, path) { var cur = root; for (var i = 0; i < path.length; i++) cur = cur.children[path[i]]; return cur; }
function renderFilterNode(node, path, flds, opItems) {
  var pStr = JSON.stringify(path);
  if (node.type === "group") {
    var gSel = buildSelect("", [{ v: "AND", l: "Группа «И» (все)" }, { v: "OR", l: "Группа «ИЛИ» (любое)" }], node.op, "getNodeByPath(filterTree[currentTab]," + pStr + ").op=value");
    var delB = path.length === 0 ? "" : '<button class="btn btn-del btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + JSON.stringify(path.slice(0,-1)) + ').children.splice(' + path[path.length-1] + ',1);openFilterModal()">✕</button>';
    var chHtml = (node.children || []).map(function(c, idx) { return renderFilterNode(c, path.concat(idx), flds, opItems); }).join("");
    return '<div class="f-tree-grp"><div class="rule-top">' + gSel + delB + '</div>' + chHtml + '<div class="row2"><button class="btn btn-sec btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + pStr + ').children.push({type:\'rule\',field:FIELDS_MAP[currentTab][0],op:\'eq\',val:\'\'});openFilterModal()">+ Условие</button><button class="btn btn-sec btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + pStr + ').children.push({type:\'group\',op:\'AND\',children:[]});openFilterModal()">+ Подгруппа</button></div></div>';
  }
  return '<div class="rule-box"><div class="rule-top">' + buildSelect("", flds, node.field, "getNodeByPath(filterTree[currentTab]," + pStr + ").field=value") + '<button class="btn btn-del btn-sm" onclick="getNodeByPath(filterTree[currentTab],' + JSON.stringify(path.slice(0, -1)) + ').children.splice(' + path[path.length - 1] + ',1);openFilterModal()">✕</button></div><div class="row2">' + buildSelect("", opItems, node.op, "getNodeByPath(filterTree[currentTab]," + pStr + ").op=value") + '<input type="text" class="fc" placeholder="Значение..." value="' + esc(node.val) + '" oninput=\'getNodeByPath(filterTree[currentTab],' + pStr + ').val=this.value\' /></div></div>';
}
function openFilterModal() {
  var flds = FIELDS_MAP[currentTab], opItems = OPS.map(function(o) { return { v: o.id, l: o.name }; });
  document.getElementById("mSheet").classList.remove("form-modal");
  document.getElementById("mSheet").innerHTML = '<div class="m-head"><h2>Фильтры списка</h2><button type="button" class="close-round" onclick="closeModal(true)">✕</button></div>' + renderFilterNode(filterTree[currentTab], [], flds, opItems) + '<div class="m-foot"><button class="btn btn-del" onclick="filterTree=JSON.parse(JSON.stringify(DEFAULT_FILTERS));openFilterModal()">Сбросить</button><button class="btn btn-pri" onclick="saveCfg();closeModal(true);animateListChange(function(){renderCurrentTab();})">Применить</button></div>';
  openModalSheet();
}
function openSortModal() {
  var sr = sortRules[currentTab], flds = FIELDS_MAP[currentTab], dirItems = [{ v: "asc", l: "По возр. ↑" }, { v: "desc", l: "По убыв. ↓" }];
  var rows = sr.map(function(r, idx) {
    return '<div class="rule-top"><span class="badge">' + (idx + 1) + '</span>' + buildSelect("", flds, r.field, "sortRules[currentTab][" + idx + "].field=value") + buildSelect("", dirItems, r.dir, "sortRules[currentTab][" + idx + "].dir=value", "max-width:130px") + '<button class="btn btn-del btn-sm" onclick="sortRules[currentTab].splice(' + idx + ',1);openSortModal()">✕</button></div>';
  }).join("");
  document.getElementById("mSheet").classList.remove("form-modal");
  document.getElementById("mSheet").innerHTML = '<div class="m-head"><h2>Порядок сортировки</h2><button type="button" class="close-round" onclick="closeModal(true)">✕</button></div>' + (rows || '<div style="text-align:center;color:var(--muted);padding:12px">Сортировка не задана</div>') + '<button class="btn btn-sec" onclick="sortRules[currentTab].push({field:FIELDS_MAP[currentTab][0],dir:\'asc\'});openSortModal()">+ Добавить колонку</button><div class="m-foot"><button class="btn btn-del" onclick="sortRules=JSON.parse(JSON.stringify(DEFAULT_SORTS));openSortModal()">Сбросить</button><button class="btn btn-pri" onclick="saveCfg();closeModal(true);animateListChange(function(){renderCurrentTab();})">Применить</button></div>';
  openModalSheet();
}
function renderSettings(area) {
  var upd = localStorage.getItem("md_upd") || "не сохранялось";
  var tzOpts = []; for (var z = -12; z <= 14; z++) tzOpts.push({ v: String(z), l: "UTC" + (z >= 0 ? "+" + z : z) + (z === 3 ? " (МСК)" : "") });
  var d = getDicts();
  var faceBtn = hasFace()
    ? '<button type="button" class="btn btn-del" onclick="disableFaceID()">Отключить Face ID</button>'
    : '<button type="button" class="btn btn-pri" onclick="setupFaceID()">Включить Face ID на iPhone</button>';
  var pinInfo = hasPin() ? "Код-пароль задан (4 цифры)" + (appSettings.pinCredId ? " · привязан к Face ID" : " · хранится в параметрах страницы") : "Код-пароль не задан — задайте его для входа";
  var isAuto = !isFileMode(), q = readQueue().length;
  area.innerHTML = '<div class="grid">' +
    '<div class="card settings-card"><h3>Режим работы</h3>' +
    '<div class="seg-sw"><button type="button" class="seg-opt ' + (isAuto ? "active" : "") + '" onclick="setDataMode(\'auto\')">Авто · 1С / кэш</button><button type="button" class="seg-opt ' + (!isAuto ? "active" : "") + '" onclick="setDataMode(\'file\')">Файл · вручную</button></div>' +
    '<p class="settings-note">' + (isAuto ? 'Онлайн при связи с 1С:Элемент, офлайн-кэш без связи. Изменения сохраняются всегда' + (q ? ' · в очереди: ' + q : '') + '.' : 'Ручной режим: загрузка и выгрузка через Excel-файл.') + '</p>' +
    '<button type="button" class="btn btn-sec" onclick="syncAllFromElement(true)">↻ Синхронизировать сейчас</button>' +
    '<label class="chk-row"><input type="checkbox" ' + (appSettings.elUse ? "checked" : "") + ' onchange="appSettings.elUse=this.checked;saveCfg();if(this.checked)syncAllFromElement(false);else updateConnBadge(false,\'Офлайн\')" /> Использовать обмен с 1С:Элемент</label>' +
    '<div class="fg"><label>Сервер (Хост)</label><input type="text" class="fc" placeholder="https://1cmycloud.com" value="' + esc(appSettings.elHost) + '" oninput="appSettings.elHost=this.value;saveCfg()" /></div>' +
    '<div class="row2"><div class="fg"><label>ClientID</label><input type="text" class="fc" value="' + esc(appSettings.elClientId) + '" oninput="appSettings.elClientId=this.value;saveCfg()" /></div>' +
    '<div class="fg"><label>ClientSecret</label><input type="password" class="fc" value="' + esc(appSettings.elClientSecret) + '" oninput="appSettings.elClientSecret=this.value;saveCfg()" /></div></div>' +
    '<div class="fg"><label>Путь получения токена</label><input type="text" class="fc" value="' + esc(appSettings.elTokenPath) + '" oninput="appSettings.elTokenPath=this.value;saveCfg()" /></div>' +
    '<div class="row2"><div class="fg"><label>URL Отправка</label><input type="text" class="fc" value="' + esc(appSettings.elSendUrl) + '" oninput="appSettings.elSendUrl=this.value;saveCfg()" /></div>' +
    '<div class="fg"><label>URL Приемка</label><input type="text" class="fc" value="' + esc(appSettings.elRecvUrl) + '" oninput="appSettings.elRecvUrl=this.value;saveCfg()" /></div></div></div>' +
    '<div class="card settings-card"><h3>Безопасность</h3><p class="settings-note">Вход по Face ID или код-паролю из 4 цифр. Хранится только хэш в параметрах страницы' + (appSettings.pinCredId ? ', привязанный к Face ID.' : '.') + '</p>' +
    faceBtn +
    '<div class="fg"><label>Код-пароль из 4 цифр</label><div class="pin-set-row"><input type="password" inputmode="numeric" maxlength="4" class="fc" id="s_pin" placeholder="••••" autocomplete="new-password" /><button type="button" class="btn btn-pri" onclick="savePinFromSettings()">Сохранить</button></div><p class="settings-note">' + pinInfo + '</p></div></div>' +
    '<div class="card settings-card"><h3>Оформление</h3>' +
    '<div class="thm-sw"><button class="thm-opt ' + (themeMode === "auto" ? "active" : "") + '" onclick="setThemeMode(\'auto\')">Авто</button><button class="thm-opt ' + (themeMode === "light" ? "active" : "") + '" onclick="setThemeMode(\'light\')">☀️ Светлая</button><button class="thm-opt ' + (themeMode === "dark" ? "active" : "") + '" onclick="setThemeMode(\'dark\')">🌙 Тёмная</button></div><p class="settings-note">Контрастные темы: белый и чёрный фон.</p></div>' +
    '<div class="card settings-card"><h3>Файл Excel</h3>' +
    '<div class="row2"><button type="button" class="btn btn-sec" onclick="document.getElementById(\'xlsIn\').click()">📂 Открыть Excel</button><button type="button" class="btn btn-suc" onclick="exportToExcel()">💾 Выгрузить Excel</button></div>' +
    '<div class="settings-note">Файл: <b>' + esc(lastFileName) + '</b> · Кэш: ' + esc(upd) + '</div>' +
    '<div class="fg"><label>Часовой пояс</label>' + buildSelect("s_tz", tzOpts, String(appSettings.tz), "appSettings.tz=Number(value);saveCfg();applyThemeDynamic(false)") + '</div>' +
    '<div class="fg"><label>Исполнитель по умолчанию</label>' + buildSelect("s_emp", d.employees, appSettings.defEmp, "appSettings.defEmp=value;saveCfg()") + '</div>' +
    '<button type="button" class="btn btn-del btn-sm" onclick="clearAll()">Очистить локальный кэш</button></div></div>';
}
function autoGrow(el) {
  if (!el) return;
  var cnt = document.getElementById("charCnt");
  if (cnt && el.id === "f_t") cnt.textContent = el.value.length + " / 1000";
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
  showToast("Создана копия (не сохранена)");
}
function openEdit(sh, idx, isNewFlag) {
  closeAllSwipes();
  modalCtx = { sh: sh, idx: idx, isNew: !!isNewFlag }; cardDirty = !!isNewFlag;
  var it = appData[sh][idx], d = getDicts(), m = document.getElementById("mSheet");
  var copyIco = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  var headActs = '<div class="m-head-acts"><button type="button" class="close-round copy-round" title="Копировать" onclick="duplicateModalItem()">' + copyIco + '</button><button type="button" class="close-round" title="Закрыть" onclick="attemptCloseModal()">✕</button></div>';
  if (sh === "All") {
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новое дело" : "Редактирование дела") + '</h2>' + headActs + '</div><div class="fg grow"><label>Текст дела</label><textarea class="fc" id="f_t" maxlength="1000" placeholder="Опишите дело..." oninput="autoGrow(this)">' + esc(it.ТекстДела || "") + '</textarea><div class="char-cnt" id="charCnt">' + (it.ТекстДела || "").length + ' / 1000</div></div><div class="row2"><div class="fg"><label>Статус</label>' + buildSelect("f_s", ENUMS.СтатусыДела, it.СтатусДела || "Не начато", "cardDirty=true") + '</div><div class="fg"><label>Приоритет</label>' + buildSelect("f_p", ENUMS.ПриоритетыДела, it.Приоритет || "Средний", "cardDirty=true") + '</div></div><div class="fg"><label>Категория</label>' + buildSelect("f_c", d.categories, it.Категория || "Общее", "cardDirty=true") + '</div><div class="fg"><label>Исполнитель</label>' + buildSelect("f_e", d.employees, it.Исполнитель, "cardDirty=true") + '</div><div class="fg"><label>Дата и время</label><input type="datetime-local" class="fc" id="f_d" value="' + toInDT(it.ДатаВыполнения) + '" oninput="cardDirty=true" /></div><div class="m-foot"><button class="btn btn-pri" onclick="saveTask(' + idx + ')">Сохранить</button></div>';
  } else if (sh === "Notes") {
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новая заметка" : "Заметка") + '</h2>' + headActs + '</div><div class="fg"><label>Дата и время</label><input type="datetime-local" class="fc" id="f_nd" value="' + toInDT(it.Период) + '" oninput="cardDirty=true" /></div><div class="fg grow"><label>Текст заметки</label><textarea class="fc" id="f_t" maxlength="1000" placeholder="Текст заметки..." oninput="autoGrow(this)">' + esc(it.ТекстЗаписи || "") + '</textarea><div class="char-cnt" id="charCnt">' + (it.ТекстЗаписи || "").length + ' / 1000</div></div><div class="m-foot"><button class="btn btn-pri" onclick="saveNote(' + idx + ')">Сохранить</button></div>';
  } else if (sh === "Vacations") {
    m.innerHTML = '<div class="m-head"><h2>' + (isNewFlag ? "Новый отпуск" : "Отпуск") + '</h2>' + headActs + '</div><div class="fg"><label>Сотрудник</label>' + buildSelect("f_e", d.employees, it.Сотрудник, "cardDirty=true") + '</div><div class="row2"><div class="fg"><label>Статус</label>' + buildSelect("f_s", ENUMS.СтатусыОтпуска, it.Статус || "Черновик", "cardDirty=true") + '</div><div class="fg"><label>Дней</label><input type="number" class="fc" id="f_n" value="' + (it.КоличествоДней || 1) + '" oninput="cardDirty=true" /></div></div><div class="row2"><div class="fg"><label>Начало</label><input type="date" class="fc" id="f_d1" value="' + toInD(it.ДатаНачала) + '" onchange="calcVacDays()" /></div><div class="fg"><label>Окончание</label><input type="date" class="fc" id="f_d2" value="' + toInD(it.ДатаОкончания) + '" onchange="calcVacDays()" /></div></div><div class="fg grow"><label>Комментарий</label><textarea class="fc" id="f_c" maxlength="1000" placeholder="Комментарий..." oninput="autoGrow(this)">' + esc(it.Комментарий || "") + '</textarea></div><div class="m-foot"><button class="btn btn-pri" onclick="saveVac(' + idx + ')">Сохранить</button></div>';
  }
  m.classList.add("form-modal");
  openModalSheet();
  setTimeout(function() { cardDirty = !!isNewFlag; }, 40);
}
function calcVacDays() {
  var a = document.getElementById("f_d1"), b = document.getElementById("f_d2"), n = document.getElementById("f_n");
  if (a && b && n && a.value && b.value) {
    var df = Math.round((new Date(b.value) - new Date(a.value)) / 86400000) + 1;
    if (df > 0) n.value = df;
  }
  cardDirty = true;
}
function openCreateModal() {
  if (currentTab === "Settings") return;
  closeAllSwipes();
  var d = getDicts(), now = fmtRuDT(getTZNow()), newId = genUUID();
  if (currentTab === "All") appData.All.unshift({ Дата: now, ДатаВыполнения: now, Категория: "Общее", Исполнитель: appSettings.defEmp || d.employees[0] || "", ТекстДела: "", Приоритет: "Средний", СтатусДела: "Не начато", Идентификатор: newId });
  else if (currentTab === "Notes") appData.Notes.unshift({ Период: now, ТекстЗаписи: "", Идентификатор: newId });
  else if (currentTab === "Vacations") { var t = toInD(getTZNow()); appData.Vacations.unshift({ Дата: now, ДатаНачала: fromInD(t), ДатаОкончания: fromInD(t), Сотрудник: appSettings.defEmp || d.employees[0] || "", КоличествоДней: 1, Статус: "Черновик", Комментарий: "", Идентификатор: newId }); }
  openEdit(currentTab, 0, true);
}
function saveTask(i) {
  var it = appData.All[i];
  Object.assign(it, { ДатаВыполнения: fromInDT(document.getElementById("f_d").value), Категория: document.getElementById("f_c").value, Исполнитель: document.getElementById("f_e").value, ТекстДела: document.getElementById("f_t").value.trim().slice(0, 1000), Приоритет: document.getElementById("f_p").value, СтатусДела: document.getElementById("f_s").value, Идентификатор: it.Идентификатор || genUUID() });
  saveSt(); pushItemToElement("All", it, false); cardDirty = false; closeModal(true); animateListChange(function() { renderCurrentTab(); }); showToast("Сохранено");
}
function saveNote(i) {
  var it = appData.Notes[i], dtEl = document.getElementById("f_nd");
  Object.assign(it, { Период: dtEl && dtEl.value ? fromInDT(dtEl.value) : (it.Период || fmtRuDT(getTZNow())), ТекстЗаписи: document.getElementById("f_t").value.trim().slice(0, 1000), Идентификатор: it.Идентификатор || genUUID() });
  saveSt(); pushItemToElement("Notes", it, false); cardDirty = false; closeModal(true); animateListChange(function() { renderCurrentTab(); }); showToast("Сохранено");
}
function saveVac(i) {
  var it = appData.Vacations[i];
  Object.assign(it, { ДатаНачала: fromInD(document.getElementById("f_d1").value), ДатаОкончания: fromInD(document.getElementById("f_d2").value), Сотрудник: document.getElementById("f_e").value, КоличествоДней: Number(document.getElementById("f_n").value) || 0, Статус: document.getElementById("f_s").value, Комментарий: document.getElementById("f_c").value.trim().slice(0, 1000), Идентификатор: it.Идентификатор || genUUID() });
  saveSt(); pushItemToElement("Vacations", it, false); cardDirty = false; closeModal(true); animateListChange(function() { renderCurrentTab(); }); showToast("Сохранено");
}
function attemptCloseModal() {
  if (cardDirty && modalCtx.sh) {
    if (confirm("Сохранить изменения?")) {
      if (modalCtx.sh === "All") saveTask(modalCtx.idx); else if (modalCtx.sh === "Notes") saveNote(modalCtx.idx); else saveVac(modalCtx.idx);
      return;
    } else if (modalCtx.isNew) { appData[modalCtx.sh].splice(modalCtx.idx, 1); saveSt(); renderCurrentTab(); }
  }
  cardDirty = false; closeModal(true);
}
function handleExcelUpload(ev) {
  var f = ev.target.files[0]; if (!f || typeof XLSX === "undefined") { if (f) showToast("Excel ещё загружается, попробуйте снова"); ev.target.value = ""; return; }
  lastFileName = f.name; localStorage.setItem("md_fn", lastFileName);
  var rd = new FileReader();
  rd.onload = function(e) {
    var wb = XLSX.read(new Uint8Array(e.target.result), { type: "array", cellDates: false });
    ["All", "Notes", "Vacations"].forEach(function(nm) { if (wb.Sheets[nm]) appData[nm] = XLSX.utils.sheet_to_json(wb.Sheets[nm], { defval: "" }); });
    appSettings.dataMode = "file"; appSettings.elUse = false; saveCfg();
    saveSt(); updateConnBadge(false, "Файл");
    renderCurrentTab(); showToast("Файл загружен · режим файла");
  };
  rd.readAsArrayBuffer(f); ev.target.value = "";
}
function exportToExcel() {
  if (typeof XLSX === "undefined") { showToast("Excel ещё загружается"); return; }
  var wb = XLSX.utils.book_new();
  var sch = { All: ["ДатаВыполнения", "Категория", "Исполнитель", "ТекстДела", "Приоритет", "СтатусДела", "Идентификатор"], Notes: ["Период", "ТекстЗаписи", "Идентификатор"], Vacations: ["ДатаНачала", "ДатаОкончания", "Сотрудник", "КоличествоДней", "Статус", "Комментарий", "Идентификатор"] };
  Object.keys(sch).forEach(function(sn) {
    var hd = sch[sn], rw = (appData[sn] || []).filter(function(r) { return !r.Удалена; }).map(function(r) {
      var o = {}; hd.forEach(function(h) { o[h] = r[h] !== undefined ? r[h] : ""; }); if (!o.Идентификатор) o.Идентификатор = genUUID(); return o;
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rw, { header: hd }), sn);
  });
  var out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = lastFileName || "МоиДела.xlsx"; a.click(); showToast("Excel сохранён");
}
function clearAll() {
  if (confirm("Очистить локальный кэш?")) {
    appData = JSON.parse(JSON.stringify(EMPTY));
    localStorage.removeItem("md_data"); localStorage.removeItem("md_queue");
    renderCurrentTab(); showToast("Кэш очищен");
  }
}
(function startApp() {
  applyThemeDynamic(false);
  var sp = document.getElementById("splash"), img = document.getElementById("splashIcon");
  img.src = window.buildAppIconDataURL(256);
  renderCurrentTab();
  syncTabUI(currentTab);
  initLockScreen();
  startSyncLoop();
  setTimeout(function() {
    document.getElementById("mainApp").classList.add("revealed");
    sp.classList.add("dissolve");
    setTimeout(function() { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 700);
  }, 900);
  syncAllFromElement(false).then(function(ok) {
    if (!ok && !appData.All.length && !appData.Notes.length && !appData.Vacations.length && !isFileMode()) {
      showToast("Офлайн-режим: данные в кэше или выберите файл Excel");
    }
  });
})();
