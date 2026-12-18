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

export default {
  async fetch(request) {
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

    let resp;
    try {
      resp = await fetch(t.toString(), init);
    } catch (e) {
      const errHeaders = new Headers();
      for (const k in CORS) errHeaders.set(k, CORS[k]);
      errHeaders.set("Content-Type", "application/json");
      errHeaders.set("Cache-Control", "no-store");
      return new Response(JSON.stringify({ error: "upstream", message: String((e && e.message) || e || "fetch failed") }), { status: 502, headers: errHeaders });
    }
    const out = new Headers();
    const rct = resp.headers.get("Content-Type");
    if (rct) out.set("Content-Type", rct);
    for (const k in CORS) out.set(k, CORS[k]);
    out.set("Cache-Control", "no-store");
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: out });
  }
};
