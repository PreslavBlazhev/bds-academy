# База данни

- **Двигател:** SQLite (файл `data/academy.db`), достъп през Prisma 6.
- **Схема:** `prisma/schema.prisma` (76 модела).
- **Миграции:** `prisma/migrations/`. Прилагат се с `npm run db:migrate` (`prisma migrate deploy`). Нова миграция в разработка: `npm run db:migrate:dev -- --name <име>`.

## Основни групи модели

| Група | Модели |
|---|---|
| Потребители | `User`, `Session`, `AuthToken`, `MfaRecoveryCode`, `UserPreference`, `ConsentRecord` |
| Каталог | `Category`, `Instructor`, `Program`, `Module`, `ProgramModule`, `ModuleCourse`, `Course`, `CourseInstructor`, `CoursePrerequisite`, `CourseFAQ`, `Bundle` |
| Съдържание на курс | `CourseSection`, `Lesson`, `LessonResource`, `MediaAsset`, `Quiz`, `Question`, `QuestionOption`, `Assignment` |
| Обучение | `CourseAccess`, `CourseAccessEvent`, `LessonProgress`, `CourseProgress`, `StudentNote`, `Favorite`, `QuizAttempt`, `QuizAnswer`, `AssignmentSubmission`, `Certificate` |
| Търговия | `Cart`, `CartItem`, `Order`, `OrderItem`, `OrderStatusHistory`, `OrderCounter`, `Payment`, `PaymentEvent`, `Refund`, `Coupon`, `CouponCourse`, `CouponCategory`, `CouponRedemption` |
| Маркетинг | `LandingPage`, `LandingPageSection`, `Campaign`, `CampaignEvent`, `NewsletterSubscription`, `Banner` |
| CMS | `Page`, `Post`, `FAQ`, `Review`, `Partner`, `JobOpening`, `Resource`, `Event`, `EventRegistration` |
| Комуникация | `ContactMessage`, `Notification`, `EmailTemplate`, `EmailLog`, `Discussion`, `DiscussionReply`, `ModerationAction` |
| Система | `SiteSetting`, `AuditLog`, `SecurityEvent`, `RateLimit`, `BackgroundJob` |

## Правила

- Парите са `Int` в центове. Валутата е отделно поле (`EUR`).
- Всички `DateTime` са в UTC.
- Демо записите имат `isDemo = true` и се премахват с `npm run demo:remove`.
- Редовете на поръчката пазят `titleSnapshot`, `unitPriceCents` и `accessSnapshot` към момента на покупката. Промяна на курса не променя старите поръчки.
- `PaymentEvent` има уникален ключ `(provider, providerEventId)`. Повторно събитие не се обработва втори път.
- Курсовете не се изтриват от админа, а се архивират, за да се запазят поръчките, достъпите и прогресът. Заявките за изтриване на профил се обработват ръчно (виж `ADMIN_GUIDE.md`).

## Seed

`npm run db:seed` създава категориите, настройките, имейл шаблоните, правните страници, демо курсовете, програмата, фунията и 3 демо акаунта със случайни пароли (в `LOCAL_ACCESS.txt`). Отказва да работи в production или без `ALLOW_DEMO_SEED=true`.
