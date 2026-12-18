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
    const headers = new Headers();
    const auth = request.headers.get("Authorization");
    if (auth) headers.set("Authorization", auth);
    const ct = request.headers.get("Content-Type");
    if (ct) headers.set("Content-Type", ct);
    const init = { method: request.method, headers, redirect: "follow" };
    if (request.method !== "GET" && request.method !== "HEAD") init.body = await request.arrayBuffer();
    const resp = await fetch(t.toString(), init);
    const out = new Headers(resp.headers);
    ["content-length", "content-encoding", "transfer-encoding", "connection"].forEach(function(k) { out.delete(k); });
    for (const k in CORS) out.set(k, CORS[k]);
    out.set("Cache-Control", "no-store");
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: out });
  }
};
