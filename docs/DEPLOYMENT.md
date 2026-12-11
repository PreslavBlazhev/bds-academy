# Публикуване

> Тази версия е подготвена и тествана **локално**. Не е публикувана като production сайт. Преди публикуване минете през `PRODUCTION_CHECKLIST.md`.

## Вариант A: един сървър (VPS) със SQLite

Подходящ за старт и умерен трафик.

1. Сървър с Node.js 22 LTS, reverse proxy (Caddy или Nginx) с HTTPS и постоянен диск.
2. Клонирайте repository-то и изпълнете `npm ci`.
3. Създайте `.env` на сървъра (не го копирайте от локалната машина):
   - `NODE_ENV=production`
   - `APP_URL=https://вашият-домейн`
   - `DATABASE_URL="file:/var/lib/bds-academy/academy.db"` (абсолютен път на постоянния диск)
   - `STORAGE_DIR=/var/lib/bds-academy/storage`
   - нови `APP_SECRET` и `APP_ENCRYPTION_KEY`, генерирани с `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
   - `EMAIL_TRANSPORT=smtp` и SMTP данни на реален доставчик
   - **без** `ALLOW_DEMO_SEED`
4. `npm run db:migrate`, после `npm run build`.
5. Създайте собственик: `npm run user:owner -- имейл "Име" "Фамилия"`.
6. Стартирайте с `npm start` чрез process manager (systemd или pm2) зад reverse proxy-то.
7. Настройте ежедневни архиви (`BACKUP_RESTORE.md`).

Reverse proxy-то трябва да подава `X-Forwarded-For` (за ограничаването на опитите) и да ограничава размера на заявките според най-големия разрешен файл.

## Вариант B: PostgreSQL и облачно хранилище

За няколко инстанса или по-голям трафик:

1. В `prisma/schema.prisma` сменете `provider = "sqlite"` на `"postgresql"`.
2. Създайте нова базова миграция за PostgreSQL (`prisma migrate dev --name init` върху празна база) и я тествайте.
3. Имплементирайте `StorageAdapter` за S3-съвместимо хранилище (`FILE_STORAGE.md`).
4. Преместете ограничаването на опитите в Redis или в споделен слой, ако ползвате няколко инстанса.

## Плащания и имейли

- Тестовият доставчик се изключва автоматично в production. Активирайте реален доставчик по `PAYMENTS.md`.
- Проверете SPF, DKIM и DMARC за домейна на подателя.

## Не публикувайте

- `.env`, `LOCAL_ACCESS.txt`, `data/`, `storage/`, `backups/`, `.local-review/` — всички са в `.gitignore`.
