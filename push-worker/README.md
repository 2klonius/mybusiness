# Push-уведомления «Мои дела» (Cloudflare Worker)

Бесплатный серверный воркер для Web Push. Приложение отправляет сюда список будущих напоминаний, а Worker раз в минуту проверяет очередь и отправляет push через Web Push (VAPID + aes128gcm). Уведомление откроет PWA и карточку напоминания.

## Развёртывание (один раз)

1. Установите Node.js 18+ и войдите в Cloudflare:
   ```bash
   cd push-worker
   npm install
   npx wrangler login
   ```
2. Создайте KV-хранилище:
   ```bash
   npx wrangler kv namespace create PUSH_KV
   ```
   Скопируйте `id` из вывода и вставьте его в `wrangler.toml` вместо `PASTE_YOUR_KV_NAMESPACE_ID`.
3. Сгенерируйте VAPID-ключи:
   ```bash
   node generate-keys.mjs
   ```
   Получите две строки: `VAPID_PUBLIC_KEY=...` и `VAPID_PRIVATE_KEY=...`.
4. Положите ключи в секреты воркера:
   ```bash
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```
   По желанию:
   ```bash
   npx wrangler secret put VAPID_SUBJECT     # например mailto:you@example.com
   npx wrangler secret put PUSH_API_TOKEN    # для будущей интеграции 1С
   ```
5. Опубликуйте:
   ```bash
   npx wrangler deploy
   ```
   Получите адрес вида `https://my-business-push.<ваш-поддомен>.workers.dev`.
6. В приложении: **Настройки → Push-уведомления** — вставьте этот URL, нажмите «Включить уведомления» и разрешите уведомления.
   На iPhone приложение должно быть добавлено на экран «Домой» (iOS 16.4+).

## API для 1С (на будущее)

`POST https://<worker>/api/reminders` с заголовком `Authorization: Bearer <PUSH_API_TOKEN>` и телом:

```json
{
  "clientId": "необязательно; если не указан — всем подписчикам",
  "kind": "All",
  "itemId": "id-дела-или-списка",
  "due": "2026-12-21T10:00:00.000Z",
  "title": "ДОМ",
  "body": "Текст дела"
}
```

Воркер поставит напоминание в очередь и отправит push в указанное время (проверка раз в минуту, cron `* * * * *`).
