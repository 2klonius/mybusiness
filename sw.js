// Service worker приложения «Мои дела»: уведомления и фоновое обновление (где поддерживается).
self.addEventListener("install", function(e) { self.skipWaiting(); });
self.addEventListener("activate", function(e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("notificationclick", function(e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(cs) {
    for (var i = 0; i < cs.length; i++) {
      if ("focus" in cs[i]) return cs[i].focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow("./index.html");
  }));
});

self.addEventListener("periodicsync", function(e) {
  if (e.tag === "sheet-sync") {
    e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(cs) {
      cs.forEach(function(c) { try { c.postMessage({ type: "sheet-sync" }); } catch (err) {} });
    }));
  }
});
