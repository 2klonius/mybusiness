// Service worker приложения «Мои дела»: уведомления и фоновое обновление (где поддерживается).
self.addEventListener("install", function(e) { self.skipWaiting(); });
self.addEventListener("activate", function(e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("notificationclick", function(e) {
  e.notification.close();
  var data = e.notification.data || {};
  var kind = data.kind || "All", id = data.id || "";
  var url = "./index.html?rem=" + encodeURIComponent(kind + ":" + id);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(cs) {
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

self.addEventListener("periodicsync", function(e) {
  if (e.tag === "sheet-sync") {
    e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(cs) {
      cs.forEach(function(c) { try { c.postMessage({ type: "sheet-sync" }); } catch (err) {} });
    }));
  }
});
