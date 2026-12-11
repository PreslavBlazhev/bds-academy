# Архитектура

## Обзор

Едно Next.js 16 приложение (App Router) с рендериране на сървъра. Данните се четат директно в Server Components през слой от услуги (`src/services`). Промените минават през Server Actions (`src/features/*/actions.ts`), които валидират входа със Zod и проверяват правата на сървъра.

```
Браузър ──► proxy.ts (CSP nonce, заглавки, защита на /admin и /dashboard)
             │
             ├─► Server Components (src/app/**/page.tsx) ──► src/services ──► Prisma ──► SQLite
             ├─► Server Actions (src/features/**/actions.ts) ──► services + audit
             └─► Route Handlers (src/app/api/**) ──► медия, PDF, експорт, прогрес
```

## Структура

| Папка | Съдържание |
|---|---|
| `src/app/(site)` | Публичен сайт, каталог, количка, плащане, табло на курсиста |
| `src/app/(learn)` | Учебен плейър (собствен layout без основното меню) |
| `src/app/(funnel)` | Фунии и офертни страници (минимален header и footer) |
| `src/app/admin` | Административен панел |
| `src/app/api` | Медия с проверка на достъпа, PDF сертификати, CSV експорт, прогрес, качване |
| `src/components` | UI компоненти: `ui/` (основни), `layout/`, `courses/`, `learn/`, `admin/`, `funnels/`, `content/` |
| `src/features` | Server Actions по области: auth, cart, checkout, learning, account, admin, funnels, marketing, events |
| `src/services` | Бизнес логика и заявки: каталог, достъп, поръчки, обучение, сертификати, фунии, настройки |
| `src/lib` | Чисти помощни модули: цени, тестове, права, формати, сигурност, storage, плащания, имейли |
| `prisma` | Схема, миграции и демо seed |
| `scripts` | Локална подготовка, архиви, демо видео, премахване на демо данни |
| `tests` | Vitest (unit, integration, security) и Playwright (e2e, a11y, responsive) |

## Ключови решения

- **Динамично рендериране** (`cacheComponents: false`). Почти всяка страница зависи от сесията и достъпа, затова е избран класическият динамичен модел.
- **SQLite + Prisma.** Нулева настройка локално. Схемата използва само преносими типове, така че миграцията към PostgreSQL изисква смяна на `provider` и нова базова миграция (виж `DEPLOYMENT.md`).
- **Пари в цели центове** (`Int`), валута EUR. Датите се пазят в UTC и се показват в Europe/Sofia (`src/lib/format.ts`, `src/lib/datetime.ts`).
- **Достъпът до курс** е отделен запис (`CourseAccess`) със статус, начало и край, плюс история на промените. Покупка, ръчно предоставяне, удължаване, прекратяване и възстановяване на сума минават през `src/services/access.ts`.
- **Плащанията** са зад интерфейс `PaymentProvider` (`src/lib/payments`). Тестовият доставчик е активен само в development и test. Stripe и банков vPOS са подготвени, но изключени.
- **Имейлите** са зад транспорт: `capture` (запис в `storage/mail`, преглед в админа) или `smtp`. Шаблоните се редактират от админа.
- **Фуниите** се публикуват като snapshot (`publishedJson`), така че промените в черновата не влизат в сила до ново публикуване.
- **Настройките** на сайта (име, лого, контакти, SEO, footer, търговски и правни версии) са в `SiteSetting` и се редактират от админа.

## Сигурност

Виж `SECURITY.md`. Правата са в `src/lib/permissions.ts` и се проверяват с `requirePermission()` във всяка админ страница и действие.
