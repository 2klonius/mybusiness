// CORS-прокси для 1С:Элемент (Cloudflare Worker).
// Разверните этот файл как Worker и укажите его URL (https://<name>.<login>.workers.dev)
// в настройках приложения «Прокси для 1С:Элемент».
// Прокси пропускает запросы только к хостам *.1cmycloud.com.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400"
};

function fail(status, message) {
  const h = new Headers();
  for (const k in CORS) h.set(k, CORS[k]);
  h.set("Content-Type", "application/json");
  h.set("Cache-Control", "no-store");
  return new Response(JSON.stringify({ error: "proxy", message: String(message || "") }), { status: status, headers: h });
}

export default {
  async fetch(request) {
    try {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS });
      }
      const reqUrl = new URL(request.url);
      const target = reqUrl.searchParams.get("url");
      if (!target) return new Response("Missing url", { status: 400, headers: CORS });
      let t;
      try { t = new URL(target); } catch (e) { return new Response("Bad url", { status: 400, headers: CORS }); }
      if (t.protocol !== "https:" || !/(^|\.)1cmycloud\.com$/i.test(t.hostname)) {
        return new Response("Host not allowed", { status: 403, headers: CORS });
      }

      let method = request.method;
      let auth = request.headers.get("Authorization") || "";
      let contentType = request.headers.get("Content-Type") || "";
      let bodyText = null;
      if (method !== "GET" && method !== "HEAD") {
        const raw = await request.text();
        if (/^text\/plain/i.test(contentType) && raw) {
          try {
            const w = JSON.parse(raw);
            if (w && w.__proxy) {
              method = String(w.method || "POST").toUpperCase();
              auth = w.auth || "";
              contentType = w.contentType || "";
              bodyText = (w.body === null || w.body === undefined) ? null : String(w.body);
            } else {
              bodyText = raw;
            }
          } catch (e) {
            bodyText = raw;
          }
        } else {
          bodyText = raw;
        }
      }

      const headers = new Headers();
      if (auth) headers.set("Authorization", auth);
      if (contentType) headers.set("Content-Type", contentType);
      const init = { method: method, headers: headers, redirect: "follow" };
      if (bodyText !== null && method !== "GET" && method !== "HEAD") init.body = bodyText;

      let resp, buf, lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(function() { ctrl.abort(); }, 5000);
        try {
          resp = await fetch(t.toString(), Object.assign({}, init, { signal: ctrl.signal }));
          buf = await resp.arrayBuffer();
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
        } finally {
          clearTimeout(timer);
        }
      }
      if (lastErr) return fail(504, (lastErr && lastErr.message) || lastErr || "upstream error");

      const out = new Headers();
      const rct = resp.headers.get("Content-Type");
      if (rct) out.set("Content-Type", rct);
      for (const k in CORS) out.set(k, CORS[k]);
      out.set("Cache-Control", "no-store");
      return new Response(buf, { status: resp.status, statusText: resp.statusText, headers: out });
    } catch (e) {
      return fail(500, (e && e.message) || e || "proxy error");
    }
  }
};
