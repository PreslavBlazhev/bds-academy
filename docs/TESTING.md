# Тестове

Всички тестове работят върху **изолирани бази**. Основната локална база `data/academy.db` никога не се използва.

| Команда | Какво | База |
|---|---|---|
| `npm run test:unit` | цени, промокодове, оценяване на тестове, дати, търсене, UTM, секции на фунии, права, UI компоненти (React Testing Library) | без база / `.test-data/test.db` |
| `npm run test:integration` | покупка, идемпотентни плащания, неуспешни и изчакващи плащания, несъответствие в сумата, промокод, възстановяване, безплатно записване, изтичане и удължаване на достъп, регистрация, вход, заключване, прогрес, сертификати, архив и възстановяване | `.test-data/test.db` |
| `npm run test:security` | XSS, open redirect, CSP, AES-GCM, TOTP, ограничаване на опитите, path traversal, проверка на файлове, частни файлове без достъп, подпис на webhook | `.test-data/test.db` |
| `npm test` | всичко горе | |
| `npm run test:e2e` | Playwright: потребителски пътища, a11y (axe-core, WCAG 2.1 AA), мобилен изглед | `.test-data/e2e/e2e.db` на собствен сървър (порт 3100) |

## Как е постигната изолацията

- `tests/global-setup.ts` изтрива и пресъздава `.test-data/`, изпълнява миграциите и **отказва** да продължи, ако пътят сочи към `data/academy.db`.
- `scripts/e2e-server.mjs` стартира отделен Next.js сървър със собствена база, storage, build папка (`.next-e2e`) и файл с пароли (`.test-data/e2e/ACCESS.txt`). Демо данните се генерират наново при всяко пускане.
- Тестът за архив и възстановяване работи изцяло в `.test-data/backup-test/`.

## E2E сценарии

- посетител: начало → каталог → курс → безплатен урок;
- заключен урок без покупка не показва съдържание;
- **нов курсист: регистрация → количка → тестово плащане → достъп → урок**;
- курсист няма достъп до администрацията;
- собственик: табло, курсове, потребители;
- проверка на несъществуващ сертификат;
- axe проверка на 11 публични страници, таблото, урока и администрацията (без сериозни и критични нарушения);
- клавиатура: skip link;
- мобилен изглед (Pixel 7): без хоризонтално превъртане и с работещо меню.

## Първо пускане на E2E

```bash
npx playwright install chromium
npm run test:e2e
```

Отчетът за последното пускане е в `.local-review/TEST_REPORT.md` (локално).

## CI (GitHub Actions)

Готовият workflow е в `docs/ci/ci.yml` (Node 22, `permissions: contents: read`, без secrets и без deploy): typecheck, lint, тестове, `npm audit`, production build и E2E.

Не е активиран автоматично, защото токенът, с който е качено repository-то, няма право `workflow`. За активиране:

```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows && git mv docs/ci/ci.yml .github/workflows/ci.yml
git commit -m "Enable CI" && git push
```
