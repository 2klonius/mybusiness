// Web Push воркер для «Мои дела» (Cloudflare Workers, без npm-зависимостей).
// Эндпоинты: GET /vapid-public-key, POST /subscribe, POST /reminders, POST /unsubscribe,
// POST /api/reminders (для будущей интеграции 1С, требует PUSH_API_TOKEN).

const enc = new TextEncoder();

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, cors || {})
  });
}

function b64uEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64uDecode(s) {
  s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes() {
  let len = 0;
  for (let i = 0; i < arguments.length; i++) len += arguments[i].length;
  const out = new Uint8Array(len);
  let off = 0;
  for (let i = 0; i < arguments.length; i++) { out.set(arguments[i], off); off += arguments[i].length; }
  return out;
}

async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt, info: info }, key, len * 8);
  return new Uint8Array(bits);
}

async function vapidAuthHeader(endpoint, env) {
  const pub = b64uDecode(env.VAPID_PUBLIC_KEY);
  const priv = b64uDecode(env.VAPID_PRIVATE_KEY);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID_PUBLIC_KEY must be an uncompressed P-256 key (65 bytes)");
  if (priv.length !== 32) throw new Error("VAPID_PRIVATE_KEY must be 32 bytes");
  const jwk = {
    kty: "EC", crv: "P-256", ext: true,
    x: b64uEncode(pub.slice(1, 33)),
    y: b64uEncode(pub.slice(33, 65)),
    d: b64uEncode(priv)
  };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const origin = new URL(endpoint).origin;
  const header = { typ: "JWT", alg: "ES256" };
  const payload = {
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT || "mailto:admin@example.com"
  };
  const input = b64uEncode(enc.encode(JSON.stringify(header))) + "." + b64uEncode(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(input));
  return "vapid t=" + input + "." + b64uEncode(new Uint8Array(sig)) + ", k=" + env.VAPID_PUBLIC_KEY;
}

async function encryptPayload(subscription, payloadObj) {
  if (!subscription || !subscription.keys || !subscription.keys.p256dh || !subscription.keys.auth) {
    throw new Error("bad subscription keys");
  }
  const p256dh = b64uDecode(subscription.keys.p256dh);
  const authSecret = b64uDecode(subscription.keys.auth);
  const uaPub = await crypto.subtle.importKey("raw", p256dh, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaPub }, eph.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = concatBytes(enc.encode("WebPush: info\0"), p256dh, asPub);
  const ikm = await hkdf(authSecret, shared, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const plaintext = concatBytes(enc.encode(JSON.stringify(payloadObj)), new Uint8Array([2]));
  const cekKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, cekKey, plaintext));
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = 65;
  header.set(asPub, 21);
  return concatBytes(header, cipher);
}

async function sendPush(env, subscription, payload) {
  const auth = await vapidAuthHeader(subscription.endpoint, env);
  const body = await encryptPayload(subscription, Object.assign({}, payload, {
    data: { kind: payload.kind || "All", id: payload.id || payload.itemId || "" }
  }));
  const res = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      "Authorization": auth,
      "TTL": String(payload.ttl || 300),
      "Urgency": "normal",
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream"
    },
    body: body
  });
  if (res.status === 404 || res.status === 410) return { gone: true, status: res.status };
  if (!res.ok) throw new Error("push service status " + res.status);
  return { ok: true, status: res.status };
}

async function readReminders(env, clientId) {
  try { return JSON.parse((await env.PUSH_KV.get("rem:" + clientId)) || "[]") || []; } catch (e) { return []; }
}

function reminderKind(r) { return r && r.kind === "Buy" ? "Buy" : "All"; }
function reminderItemKey(r) { return reminderKind(r) + "|" + String((r && r.itemId) || ""); }
function reminderKey(r) {
  if (!r) return "";
  const kind = reminderKind(r), itemId = String(r.itemId || ""), due = String(r.due || "");
  if (itemId) return kind + "|" + itemId + "|" + due;
  return String(r.id || "") + "|" + due;
}
async function mergeReminders(env, clientId, incoming) {
  const existing = await readReminders(env, clientId);
  const incomingList = (incoming || []).filter(function(r) { return r && r.due; });
  const incomingItems = {}, incomingKeys = {};
  incomingList.forEach(function(r) {
    const kind = reminderKind(r), itemId = String(r.itemId || "");
    const obj = { kind: kind, itemId: itemId, due: String(r.due) };
    incomingKeys[reminderKey(obj)] = 1;
    if (itemId) incomingItems[reminderItemKey(obj)] = 1;
  });
  const sent = {};
  existing.forEach(function(r) { if (r && r.sent) sent[reminderKey(r)] = true; });
  const out = [], seen = {};
  existing.forEach(function(r) {
    if (!r || !r.id || String(r.id).indexOf("api:") !== 0) return;
    if (r.itemId && incomingItems[reminderItemKey(r)]) return;
    const key = reminderKey(r);
    if (seen[key]) return;
    seen[key] = 1;
    out.push(r);
  });
  incomingList.forEach(function(r) {
    const kind = reminderKind(r), itemId = String(r.itemId || "");
    const id = String(r.id || (kind + ":" + itemId + ":" + r.due));
    const obj = {
      id: id, kind: kind, itemId: itemId, due: String(r.due),
      title: String(r.title || "Мои дела"), body: String(r.body || ""),
      tag: String(r.tag || ("rem-" + kind + "-" + itemId))
    };
    const key = reminderKey(obj);
    if (seen[key]) return;
    seen[key] = 1;
    obj.sent = !!sent[key];
    out.push(obj);
  });
  await env.PUSH_KV.put("rem:" + clientId, JSON.stringify(out));
  return out.length;
}

async function listKeys(env, prefix) {
  const out = [];
  let cursor = undefined;
  do {
    const res = await env.PUSH_KV.list({ prefix: prefix, cursor: cursor, limit: 1000 });
    (res.keys || []).forEach(function(k) { out.push(k.name); });
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);
  return out;
}

async function sendDue(env) {
  const now = Date.now();
  const keys = await listKeys(env, "sub:");
  for (const key of keys) {
    const clientId = key.slice(4);
    let subRec;
    try { subRec = JSON.parse((await env.PUSH_KV.get(key)) || "null"); } catch (e) { subRec = null; }
    if (!subRec || !subRec.subscription || !subRec.subscription.endpoint) continue;
    const list = await readReminders(env, clientId);
    if (!list.length) continue;
    let changed = false, gone = false;
    for (const r of list) {
      if (!r || r.sent) continue;
      const due = Date.parse(r.due);
      if (!isFinite(due) || due > now) continue;
      if (due < now - 15 * 60 * 1000) { r.sent = true; changed = true; continue; }
      try {
        const result = await sendPush(env, subRec.subscription, {
          title: r.title || "Мои дела", body: r.body || "", tag: r.tag,
          kind: r.kind || "All", id: r.itemId || ""
        });
        r.sent = true; changed = true;
        if (result.gone) { gone = true; break; }
      } catch (e) {
        console.error("push error", clientId, r.id, e && e.message);
      }
    }
    if (changed) await env.PUSH_KV.put("rem:" + clientId, JSON.stringify(list));
    if (gone) await env.PUSH_KV.delete(key);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

async function readJson(request) {
  try { return await request.json(); } catch (e) { return null; }
}

function validSubscription(s) {
  return !!(s && s.endpoint && s.keys && s.keys.p256dh && s.keys.auth);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (request.method === "GET" && url.pathname === "/vapid-public-key") {
      return json({ key: env.VAPID_PUBLIC_KEY || "" }, 200, CORS);
    }

    if (request.method === "POST" && url.pathname === "/subscribe") {
      const body = await readJson(request);
      if (!body || !body.clientId || !validSubscription(body.subscription)) return json({ ok: false, error: "bad subscription" }, 400, CORS);
      const clientId = String(body.clientId).slice(0, 120);
      await env.PUSH_KV.put("sub:" + clientId, JSON.stringify({
        subscription: body.subscription, timezone: body.timezone || 3, ua: String(body.ua || "").slice(0, 300), updated: Date.now()
      }));
      if (Array.isArray(body.reminders)) await mergeReminders(env, clientId, body.reminders);
      return json({ ok: true }, 200, CORS);
    }

    if (request.method === "POST" && url.pathname === "/reminders") {
      const body = await readJson(request);
      if (!body || !body.clientId) return json({ ok: false, error: "bad clientId" }, 400, CORS);
      const clientId = String(body.clientId).slice(0, 120);
      const count = await mergeReminders(env, clientId, Array.isArray(body.reminders) ? body.reminders : []);
      return json({ ok: true, count: count }, 200, CORS);
    }

    if (request.method === "POST" && url.pathname === "/unsubscribe") {
      const body = await readJson(request);
      if (!body || !body.clientId) return json({ ok: false, error: "bad clientId" }, 400, CORS);
      const clientId = String(body.clientId).slice(0, 120);
      await env.PUSH_KV.delete("sub:" + clientId);
      await env.PUSH_KV.delete("rem:" + clientId);
      return json({ ok: true }, 200, CORS);
    }

    // API для будущей интеграции 1С: Authorization: Bearer <PUSH_API_TOKEN>
    if (request.method === "POST" && url.pathname === "/api/reminders") {
      const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!env.PUSH_API_TOKEN || token !== env.PUSH_API_TOKEN) return json({ ok: false, error: "unauthorized" }, 401, CORS);
      const body = await readJson(request);
      if (!body) return json({ ok: false, error: "bad body" }, 400, CORS);
      const remove = body.remove === true || body.remove === 1 || body.remove === "1";
      if (!remove && !body.due) return json({ ok: false, error: "due required" }, 400, CORS);
      const kind = body.kind === "Buy" ? "Buy" : "All";
      const itemId = String(body.itemId || "");
      const apiId = body.id ? String(body.id) : "";
      const clients = body.clientId ? [String(body.clientId)] : (await listKeys(env, "sub:")).map(function(k) { return k.slice(4); });
      for (const clientId of clients) {
        let list = await readReminders(env, clientId);
        list = list.filter(function(r) {
          if (!r) return false;
          if (apiId && String(r.id || "") === ("api:" + apiId)) return false;
          if (itemId && reminderKind(r) === kind && String(r.itemId || "") === itemId) return false;
          if (!itemId && !apiId && body.tag && String(r.tag || "") === String(body.tag)) return false;
          return true;
        });
        if (!remove) {
          list.push({
            id: "api:" + (apiId || (Date.now() + "_" + Math.random())),
            kind: kind, itemId: itemId, due: String(body.due),
            title: String(body.title || "Мои дела"), body: String(body.body || ""),
            tag: String(body.tag || ("rem-" + kind + "-" + itemId)), sent: false
          });
        }
        await env.PUSH_KV.put("rem:" + clientId, JSON.stringify(list));
      }
      return json({ ok: true, clients: clients.length, removed: remove }, 200, CORS);
    }

    return json({ ok: true, service: "my-business-push" }, 200, CORS);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendDue(env));
  }
};
