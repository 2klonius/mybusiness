// CORS-прокси для приложения «Мои дела» на Google Apps Script (без Cloudflare Worker).
//
// Как подключить:
// 1. Создайте новую Google Таблицу (можно пустую) на https://sheets.new
// 2. Откройте: Расширения → Apps Script.
// 3. Удалите весь код в редакторе и вставьте этот файл целиком.
// 4. Нажмите «Развернуть» → «Новое развёртывание».
//    - Тип: Веб-приложение
//    - Запуск от имени: Я
//    - У кого есть доступ: Все
//    Нажмите «Развернуть», при запросе разрешений разрешите доступ
//    (если Google предупреждает — «Дополнительные настройки» → «Перейти на страницу … (небезопасно)»).
// 5. Скопируйте URL вида https://script.google.com/macros/s/.../exec
// 6. В приложении «Мои дела»: Настройки → «URL прокси-сервера» — вставьте этот URL
//    вместо адреса workers.dev. Нажмите «Проверить прокси» — должно быть «Прокси доступен».
//
// Прокси пропускает запросы только к хостам *.1cmycloud.com.

function doGet(e) {
  return ContentService.createTextOutput("Missing url");
}

function doPost(e) {
  var out = { __gp: 1, status: 500, text: "", ct: "application/json" };
  try {
    var target = "";
    if (e && e.parameter && e.parameter.url) target = String(e.parameter.url);
    if (!target) {
      out.status = 400;
      out.text = "Missing url";
      return jsonOut(out);
    }
    var u = target.match(/^https:\/\/([^\/?#]+)/i);
    if (!u || !/(^|\.)1cmycloud\.com$/i.test(u[1])) {
      out.status = 403;
      out.text = "Host not allowed";
      return jsonOut(out);
    }

    var raw = (e && e.postData && e.postData.contents) || "";
    var w = null;
    try { w = JSON.parse(raw); } catch (err) { w = null; }
    if (!w || !w.__proxy) {
      out.status = 400;
      out.text = "Bad request";
      return jsonOut(out);
    }

    var method = String(w.method || "POST").toUpperCase();
    var headers = {};
    if (w.auth) headers["Authorization"] = String(w.auth);
    if (w.contentType) headers["Content-Type"] = String(w.contentType);
    var opts = {
      method: method,
      headers: headers,
      muteHttpExceptions: true,
      followRedirects: true,
      validateHttpsCertificates: true
    };
    if (method !== "GET" && method !== "HEAD" && w.body !== null && w.body !== undefined) {
      opts.payload = String(w.body);
    }

    var resp = UrlFetchApp.fetch(target, opts);
    out.status = resp.getResponseCode();
    out.text = resp.getContentText();
    var ct = "";
    try { ct = resp.getHeaders()["Content-Type"] || resp.getHeaders()["content-type"] || ""; } catch (eh) {}
    out.ct = ct || "application/json";
    return jsonOut(out);
  } catch (err) {
    out.status = 502;
    out.text = String((err && err.message) || err || "proxy error");
    return jsonOut(out);
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
