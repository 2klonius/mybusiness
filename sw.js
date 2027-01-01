// Service worker приложения «Мои дела»: офлайн-кэш, уведомления и фоновое обновление.
var MD_SW_VER = "20261232a";
var MD_CACHE = "md-static-" + MD_SW_VER;
var MD_PRECACHE = [
  "./",
  "./index.html",
  "./styles.css?v=" + MD_SW_VER,
  "./core.js?v=" + MD_SW_VER,
  "./ux.js?v=" + MD_SW_VER,
  "./ui.js?v=" + MD_SW_VER,
  "./google-sheet-writer.gs",
  "./manifest.webmanifest",
  "./favicon-16.png?v=2",
  "./favicon-32.png?v=2",
  "./favicon-64.png?v=2",
  "./icon-180.png?v=2",
  "./icon-192.png?v=2",
  "./icon-512.png?v=2"
];
var MD_STATIC_RE = /\.(?:css|js|png|svg|ico|webmanifest|woff2?)(?:\?|$)/i;

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil((async function () {
    try {
      var cache = await caches.open(MD_CACHE);
      await Promise.all(MD_PRECACHE.map(function (url) {
        return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
      }));
    } catch (err) {}
  })());
});

self.addEventListener("activate", function (e) {
  e.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) {
        if (k.indexOf("md-static-") === 0 && k !== MD_CACHE) return caches.delete(k);
      }));
    } catch (err) {}
    try { await self.clients.claim(); } catch (err) {}
  })());
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (!req || req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; // Google Таблица и Apps Script — только сеть
  if (req.headers && req.headers.get("range")) return;

  // Навигация: сеть, при офлайне — кэшированный index.html
  if (req.mode === "navigate") {
    e.respondWith((async function () {
      try {
        var fresh = await fetch(req);
        try {
          var c = await caches.open(MD_CACHE);
          c.put("./index.html", fresh.clone()).catch(function () {});
        } catch (err) {}
        return fresh;
      } catch (err) {
        var cache = await caches.open(MD_CACHE);
        var cached = await cache.match("./index.html") || await cache.match("./");
        return cached || new Response("<!doctype html><meta charset=utf-8><title>Мои дела</title><p>Нет сети. Откройте приложение позже.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }

  // Статика: cache-first + фоновое обновление
  if (MD_STATIC_RE.test(url.pathname) || url.pathname === "/" || url.pathname.slice(-1) === "/") {
    e.respondWith((async function () {
      var cache = await caches.open(MD_CACHE);
      var cached = await cache.match(req, { ignoreSearch: false });
      if (!cached) {
        // Для версионированных ассетов допускаем совпадение без query
        if (/[?&]v=/.test(url.search)) cached = await cache.match(req, { ignoreSearch: true });
      }
      var net = fetch(req).then(function (res) {
        if (res && res.ok) cache.put(req, res.clone()).catch(function () {});
        return res;
      }).catch(function () { return null; });
      if (cached) { e.waitUntil(net.catch(function () {})); return cached; }
      var fresh = await net;
      if (fresh) return fresh;
      return new Response("", { status: 504, statusText: "offline" });
    })());
    return;
  }
  // Остальные same-origin GET — обычный сетевой запрос
});

self.addEventListener("message", function (e) {
  if (e && e.data && e.data.type === "skip-waiting") { try { self.skipWaiting(); } catch (err) {} }
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var data = e.notification.data || {};
  var kind = data.kind || "All", id = data.id || "";
  var url = "./index.html?rem=" + encodeURIComponent(kind + ":" + id);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if ("focus" in c) {
        try { c.postMessage({ type: "open-reminder", kind: kind, id: id }); } catch (err) {}
        return c.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  }));
});

self.addEventListener("push", function (e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { try { data = { body: e.data ? e.data.text() : "" }; } catch (e2) { data = {}; } }
  var title = data.title || "Мои дела";
  var kind = data.kind || (data.data && data.data.kind) || "All";
  var id = data.id || data.itemId || (data.data && data.data.id) || "";
  var due = data.due || data.dueTs || (data.data && data.data.due) || "";
  var opts = {
    body: data.body || "",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: data.tag || ("rem-" + kind + "-" + id),
    renotify: true,
    data: { kind: kind, id: id, due: due }
  };
  e.waitUntil((async function () {
    try {
      var cache = await caches.open("md-push-marks");
      await cache.put(new Request("./__md_push__/" + encodeURIComponent(kind + ":" + id)), new Response(JSON.stringify({ due: due, ts: Date.now() }), { headers: { "Content-Type": "application/json" } }));
    } catch (err) {}
    try { await self.registration.showNotification(title, opts); } catch (err) {}
  })());
});

function mdB64uToU8(base64) {
  var pad = "=".repeat((4 - (String(base64 || "").length % 4)) % 4);
  var b64 = String(base64 || "").replace(/-/g, "+").replace(/_/g, "/") + pad;
  var raw = atob(b64), out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
self.addEventListener("pushsubscriptionchange", function (e) {
  e.waitUntil((async function () {
    var clients = [];
    try { clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true }); } catch (err) {}
    if (clients && clients.length) {
      clients.forEach(function (c) { try { c.postMessage({ type: "pushsubscriptionchange" }); } catch (err) {} });
      return;
    }
    try {
      var cache = await caches.open("md-push-config");
      var res = await cache.match("./__push_cfg__");
      if (!res) return;
      var cfg = await res.json();
      if (!cfg || !cfg.base || !cfg.clientId || !cfg.vapid) return;
      var sub = e.newSubscription;
      if (!sub) {
        sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: mdB64uToU8(cfg.vapid) });
      }
      var subJson = sub && typeof sub.toJSON === "function" ? sub.toJSON() : sub;
      await fetch(String(cfg.base).replace(/\/+$/, "") + "/subscribe", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: cfg.clientId, subscription: subJson, timezone: cfg.timezone || 3, ua: cfg.ua || "" })
      });
    } catch (err) {}
  })());
});

self.addEventListener("periodicsync", function (e) {
  if (e.tag === "sheet-sync") {
    e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
      cs.forEach(function (c) { try { c.postMessage({ type: "sheet-sync" }); } catch (err) {} });
    }));
  }
});
