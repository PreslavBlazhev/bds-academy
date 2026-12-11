/**
 * BDS Academy — development seed.
 * Създава ТОЧНО 3 демонстрационни курса (isDemo=true), една демо програма, една демо фуния,
 * базови категории, FAQ, правни шаблони и три локални акаунта с генерирани пароли.
 * Не се изпълнява в production. Идемпотентен — повторното изпълнение не дублира данни
 * и не сменя паролите на съществуващи акаунти.
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, access, chmod } from "node:fs/promises";
import path from "node:path";
import { execSync } from "node:child_process";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { LEGAL_PAGES, INFO_PAGES, HOME_FAQ } from "./content";

const db = new PrismaClient();
const ROOT = process.cwd();
const STORAGE = path.resolve(ROOT, process.env.STORAGE_DIR ?? "./storage");

function guard() {
  if (process.env.NODE_ENV === "production") throw new Error("Seed-ът е забранен в production.");
  if (process.env.ALLOW_DEMO_SEED !== "true") throw new Error("ALLOW_DEMO_SEED не е true — seed-ът е спрян.");
  const url = process.env.DATABASE_URL ?? "";
  if (/prod/i.test(url)) throw new Error("DATABASE_URL изглежда като production база — seed-ът е спрян.");
}

function password() {
  // 4 групи по 5 символа от безопасна азбука ≈ 100 бита ентропия
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(20);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 5)}-${chars.slice(5, 10)}-${chars.slice(10, 15)}-${chars.slice(15, 20)}`;
}

const argon = (p: string) => hash(p, { algorithm: 2, memoryCost: 19456, timeCost: 3, parallelism: 1, outputLen: 32 });

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function storeFile(area: string, ext: string, data: Buffer) {
  const key = `${area}/${randomUUID()}.${ext}`;
  const full = path.join(STORAGE, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
  return key;
}

async function makeDemoPdf(title: string, lines: string[]) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await readFile(path.join(ROOT, "assets/fonts/Inter_400Regular.ttf")), { subset: true });
  const bold = await doc.embedFont(await readFile(path.join(ROOT, "assets/fonts/Inter_700Bold.ttf")), { subset: true });
  const page = doc.addPage([595.28, 841.89]);
  page.drawRectangle({ x: 0, y: 811, width: 595.28, height: 31, color: rgb(0.145, 0.388, 0.922) });
  page.drawText("DEMO МАТЕРИАЛ · BDS Academy", { x: 48, y: 822, size: 10, font: bold, color: rgb(1, 1, 1) });
  page.drawText(title, { x: 48, y: 760, size: 20, font: bold, color: rgb(0.06, 0.09, 0.16) });
  let y = 720;
  for (const line of lines) {
    page.drawText(line, { x: 48, y, size: 12, font, color: rgb(0.2, 0.25, 0.33), maxWidth: 500 });
    y -= 24;
  }
  page.drawText("Това е демонстрационен файл за проверка на изтеглянето на материали.", { x: 48, y: 60, size: 9, font, color: rgb(0.39, 0.45, 0.55) });
  return Buffer.from(await doc.save());
}

async function ensureSettings() {
  const defaults: Record<string, unknown> = {
    site: { contactEmail: "info@example.test", workingHours: "Понеделник – петък, 10:00 – 18:00" },
  };
  for (const [key, value] of Object.entries(defaults)) {
    const row = await db.siteSetting.findUnique({ where: { key } });
    if (!row) await db.siteSetting.create({ data: { key, value: JSON.stringify(value) } });
  }
}

async function ensureCategories() {
  const cats = [
    { slug: "biznes", name: "Бизнес", icon: "Briefcase", description: "Управление, планиране и развитие на бизнеса." },
    { slug: "marketing", name: "Маркетинг", icon: "Megaphone", description: "Дигитален маркетинг, реклама и съдържание." },
    { slug: "prodazhbi", name: "Продажби", icon: "Handshake", description: "Работа с клиенти и продажбени процеси." },
    { slug: "programirane", name: "Програмиране", icon: "Code2", description: "Софтуерна разработка и уеб технологии." },
    { slug: "izkustven-intelekt", name: "Изкуствен интелект", icon: "Sparkles", description: "Практическо приложение на AI инструменти." },
    { slug: "predpriemachestvo", name: "Предприемачество", icon: "Rocket", description: "Стартиране и развитие на собствен проект." },
    { slug: "digitalni-uslugi", name: "Дигитални услуги", icon: "MonitorSmartphone", description: "Уебсайтове, автоматизации и онлайн услуги." },
  ];
  for (const [i, c] of cats.entries()) {
    await db.category.upsert({ where: { slug: c.slug }, create: { ...c, sortOrder: i }, update: {} });
  }
}

async function ensurePages() {
  for (const p of [...LEGAL_PAGES, ...INFO_PAGES]) {
    await db.page.upsert({ where: { slug: p.slug }, create: p, update: {} });
  }
  if ((await db.fAQ.count()) === 0) {
    for (const [i, f] of HOME_FAQ.entries()) await db.fAQ.create({ data: { ...f, sortOrder: i } });
  }
}

const DEMO_SLUGS = ["demo-vavedenie-v-digitalniya-marketing", "demo-kak-da-privlichame-poveche-klienti", "demo-izkustven-intelekt-za-biznesa"];

async function seedDemoContent() {
  const already = await db.course.count({ where: { slug: { in: DEMO_SLUGS } } });
  if (already > 0) {
    console.log("• Демо курсовете вече съществуват — пропускам.");
    return;
  }

  const instructor = await db.instructor.upsert({
    where: { slug: "demo-prepodavatel" },
    create: {
      slug: "demo-prepodavatel",
      name: "Демо преподавател",
      title: "Примерен профил за демонстрация",
      bio: "Това е демонстрационен профил на преподавател. Заменете го с реален преподавател от административния панел → Обучения → Преподаватели.",
      isDemo: true,
    },
    update: {},
  });

  // Демо медия: видео (ако е генерирано) и PDF материали
  let videoMediaId: string | null = null;
  const demoVideo = path.join(ROOT, "assets/demo/demo-lesson.webm");
  if (await exists(demoVideo)) {
    const data = await readFile(demoVideo);
    const key = await storeFile("private/videos", "webm", data);
    const m = await db.mediaAsset.create({
      data: { storageKey: key, filename: "demo-lesson.webm", mimeType: "video/webm", sizeBytes: data.length, kind: "VIDEO", isDemo: true, visibility: "PRIVATE" },
    });
    videoMediaId = m.id;
  } else {
    console.warn("• assets/demo/demo-lesson.webm липсва — видео уроците ще използват текстов режим.");
  }
  const videoLesson = (seconds: number) =>
    videoMediaId ? { type: "VIDEO" as const, videoProvider: "LOCAL" as const, videoRef: videoMediaId, durationSeconds: seconds } : { type: "TEXT" as const, durationSeconds: seconds };

  const pdf1 = await makeDemoPdf("Чеклист: първи стъпки в дигиталния маркетинг", [
    "1. Определете една ясна цел за следващите 30 дни.",
    "2. Опишете кой е Вашият клиент и къде прекарва време онлайн.",
    "3. Изберете един канал, с който да започнете.",
    "4. Подгответе едно полезно съдържание седмично.",
    "5. Отбелязвайте резултатите всяка седмица.",
  ]);
  const pdf2 = await makeDemoPdf("Работен лист: пътят на клиента", [
    "Откъде идва клиентът? ______________________",
    "Какво вижда първо? ______________________",
    "Какво го спира да се свърже с Вас? ______________________",
    "Какво ще промените тази седмица? ______________________",
  ]);
  const mk = async (data: Buffer, filename: string) => {
    const key = await storeFile("private/materials", "pdf", data);
    return db.mediaAsset.create({ data: { storageKey: key, filename, mimeType: "application/pdf", sizeBytes: data.length, kind: "DOCUMENT", isDemo: true } });
  };
  const pdfMedia1 = await mk(pdf1, "demo-cheklist-digitalen-marketing.pdf");
  const pdfMedia2 = await mk(pdf2, "demo-raboten-list-patyat-na-klienta.pdf");

  const marketing = await db.category.findUniqueOrThrow({ where: { slug: "marketing" } });
  const sales = await db.category.findUniqueOrThrow({ where: { slug: "prodazhbi" } });
  const ai = await db.category.findUniqueOrThrow({ where: { slug: "izkustven-intelekt" } });
  const now = new Date();
  const lessonText = (t: string) =>
    `Това е **демонстрационен урок** („${t}“). Той показва как изглежда текстовото съдържание под видеото: заглавия, списъци и полезни бележки.\n\n## Основни моменти\n\n- Кратко въведение в темата\n- Пример от практиката\n- Задача за самостоятелна работа\n\n> Съвет: заменете това съдържание с реален урок от административния панел.`;

  // ── ДЕМО КУРС 1 — безплатен ──
  const c1 = await db.course.create({
    data: {
      slug: DEMO_SLUGS[0],
      title: "ДЕМО | Въведение в дигиталния маркетинг",
      shortDescription: "Кратък демонстрационен курс, който показва как изглежда безплатно обучение в академията.",
      description:
        "Това е **демонстрационен курс**. Той съществува, за да можете да разгледате как работят безплатното записване, уроците, материалите и проследяването на прогреса.\n\nВ курса има два модула и три кратки урока.",
      level: "BEGINNER",
      status: "PUBLISHED",
      isDemo: true,
      isFeatured: true,
      isFree: true,
      priceCents: 0,
      accessType: "UNLIMITED",
      categoryId: marketing.id,
      imageKey: "/images/demo/course-marketing.svg",
      audience: JSON.stringify(["Собственици на малък бизнес", "Начинаещи в маркетинга"]),
      outcomes: JSON.stringify(["Да разберете основните канали", "Да поставите първа измерима цел"]),
      skills: JSON.stringify(["Планиране", "Основи на дигиталния маркетинг"]),
      includes: JSON.stringify(["3 кратки урока", "1 PDF материал", "Достъп без ограничение"]),
      prerequisites: JSON.stringify(["Не са необходими предварителни знания"]),
      completionRule: "Завършете всички уроци.",
      publishedAt: now,
      popularity: 3,
      seoDescription: "Демонстрационен безплатен курс в BDS Academy.",
      noIndex: true,
      instructors: { create: { instructorId: instructor.id } },
      faqs: { create: [{ question: "Наистина ли е безплатен?", answer: "Да. Това е демонстрационен безплатен курс.", sortOrder: 0 }] },
    },
  });
  const c1s1 = await db.courseSection.create({ data: { courseId: c1.id, title: "Модул 1: Основи", sortOrder: 0 } });
  const c1s2 = await db.courseSection.create({ data: { courseId: c1.id, title: "Модул 2: Първи стъпки", sortOrder: 1 } });
  await db.lesson.create({ data: { sectionId: c1s1.id, slug: "kakvo-e-digitalen-marketing", title: "Какво е дигитален маркетинг", summary: "Демо урок с видео.", content: lessonText("Какво е дигитален маркетинг"), sortOrder: 0, isPreview: true, ...videoLesson(32) } });
  const c1l2 = await db.lesson.create({ data: { sectionId: c1s1.id, slug: "kanali-i-celi", title: "Канали и цели", summary: "Демо текстов урок.", content: lessonText("Канали и цели"), type: "TEXT", durationSeconds: 240, sortOrder: 1 } });
  await db.lesson.create({ data: { sectionId: c1s2.id, slug: "parviyat-plan", title: "Първият Ви план", summary: "Демо урок със задача.", content: lessonText("Първият Ви план"), type: "EXERCISE", durationSeconds: 300, sortOrder: 0, exercise: "Запишете една цел за следващите 30 дни и как ще разберете, че сте я постигнали." } });
  await db.lessonResource.create({ data: { lessonId: c1l2.id, mediaId: pdfMedia1.id, title: "Чеклист: първи стъпки (PDF)" } });
  await db.mediaAsset.update({ where: { id: pdfMedia1.id }, data: { courseId: c1.id } });

  // ── ДЕМО КУРС 2 — 49 €, 60 дни ──
  const c2 = await db.course.create({
    data: {
      slug: DEMO_SLUGS[1],
      title: "ДЕМО | Как да привличаме повече клиенти",
      shortDescription: "Демонстрационен платен курс с безплатен преглед, материал и кратък тест.",
      description:
        "Това е **демонстрационен платен курс**. С него можете да проверите целия процес: безплатен преглед на урок, добавяне в количката, тестово плащане, получаване на достъп за 60 дни и решаване на тест.",
      level: "BEGINNER",
      status: "PUBLISHED",
      isDemo: true,
      isFeatured: true,
      priceCents: 4900,
      accessType: "DAYS",
      accessDays: 60,
      categoryId: sales.id,
      imageKey: "/images/demo/course-clients.svg",
      audience: JSON.stringify(["Собственици на местен бизнес", "Хора, които плащат за реклама и искат повече запитвания"]),
      outcomes: JSON.stringify(["Да проследите пътя на клиента", "Да откриете къде губите запитвания", "Да планирате една промяна седмично"]),
      skills: JSON.stringify(["Анализ на пътя на клиента", "Приоритизиране на подобрения"]),
      includes: JSON.stringify(["4 кратки урока", "1 работен лист (PDF)", "Тест с 3 въпроса", "60 дни достъп"]),
      prerequisites: JSON.stringify(["Работещ бизнес или идея"]),
      completionRule: "Завършете всички уроци и преминете теста.",
      publishedAt: new Date(now.getTime() - 1000),
      popularity: 5,
      noIndex: true,
      instructors: { create: { instructorId: instructor.id } },
      faqs: {
        create: [
          { question: "Колко време имам достъп?", answer: "60 дни от момента на покупката. Прогресът Ви се запазва и след изтичане.", sortOrder: 0 },
          { question: "Мога ли да платя с реална карта?", answer: "Не. Това е демо курс — плащането е само тестово и не се таксува нищо.", sortOrder: 1 },
        ],
      },
    },
  });
  const c2s1 = await db.courseSection.create({ data: { courseId: c2.id, title: "Модул 1: Пътят на клиента", sortOrder: 0 } });
  const c2s2 = await db.courseSection.create({ data: { courseId: c2.id, title: "Модул 2: Подобрения", sortOrder: 1 } });
  await db.lesson.create({ data: { sectionId: c2s1.id, slug: "otkade-idvat-klientite", title: "Откъде идват клиентите", summary: "Безплатен преглед.", content: lessonText("Откъде идват клиентите"), sortOrder: 0, isPreview: true, ...videoLesson(32) } });
  const c2l2 = await db.lesson.create({ data: { sectionId: c2s1.id, slug: "kade-se-gubyat-zapitvaniyata", title: "Къде се губят запитванията", summary: "Демо урок с видео.", content: lessonText("Къде се губят запитванията"), sortOrder: 1, ...videoLesson(32) } });
  await db.lesson.create({ data: { sectionId: c2s2.id, slug: "edna-promyana-sedmichno", title: "Една промяна седмично", summary: "Демо текстов урок.", content: lessonText("Една промяна седмично"), type: "TEXT", durationSeconds: 300, sortOrder: 0 } });
  const c2l4 = await db.lesson.create({ data: { sectionId: c2s2.id, slug: "proverka-na-znaniyata", title: "Проверка на знанията", summary: "Кратък тест.", content: "Решете краткия тест, за да завършите курса.", type: "QUIZ", durationSeconds: 180, sortOrder: 1 } });
  await db.lessonResource.create({ data: { lessonId: c2l2.id, mediaId: pdfMedia2.id, title: "Работен лист: пътят на клиента (PDF)" } });
  await db.mediaAsset.update({ where: { id: pdfMedia2.id }, data: { courseId: c2.id } });
  await db.quiz.create({
    data: {
      courseId: c2.id,
      lessonId: c2l4.id,
      title: "ДЕМО тест: пътят на клиента",
      description: "Три примерни въпроса за проверка на тестовата система.",
      passingScore: 67,
      maxAttempts: 3,
      showAnswers: "AFTER_SUBMIT",
      questions: {
        create: [
          {
            type: "SINGLE", prompt: "Кое е най-добре да проверите първо, ако рекламата носи посещения, но не и запитвания?", sortOrder: 0, points: 1,
            explanation: "Страницата, на която попада клиентът, често е мястото, където се губи интересът.",
            options: { create: [
              { label: "Страницата, на която попада клиентът", isCorrect: true, sortOrder: 0 },
              { label: "Цвета на логото", sortOrder: 1 },
              { label: "Броя последователи", sortOrder: 2 },
            ] },
          },
          {
            type: "MULTIPLE", prompt: "Кои от изброените са част от пътя на клиента? (изберете всички верни)", sortOrder: 1, points: 1,
            options: { create: [
              { label: "Реклама", isCorrect: true, sortOrder: 0 },
              { label: "Страница с оферта", isCorrect: true, sortOrder: 1 },
              { label: "Обаждане или запитване", isCorrect: true, sortOrder: 2 },
              { label: "Смяна на шрифта в офиса", sortOrder: 3 },
            ] },
          },
          {
            type: "TRUE_FALSE", prompt: "Вярно или невярно: добре е да променяте всичко наведнъж.", sortOrder: 2, points: 1,
            explanation: "По една промяна наведнъж позволява да разберете какво работи.",
            options: { create: [
              { label: "Вярно", sortOrder: 0 },
              { label: "Невярно", isCorrect: true, sortOrder: 1 },
            ] },
          },
        ],
      },
    },
  });

  // ── ДЕМО КУРС 3 — 99 €, неограничен, със сертификат ──
  const c3 = await db.course.create({
    data: {
      slug: DEMO_SLUGS[2],
      title: "ДЕМО | Изкуствен интелект за бизнеса",
      shortDescription: "Демонстрационен курс със сертификат, който се издава при завършване на всички уроци.",
      description:
        "Това е **демонстрационен курс** за проверка на сертификатите. След завършване на всички уроци можете да изтеглите примерен сертификат с обозначение DEMO и QR код за проверка.",
      level: "INTERMEDIATE",
      status: "PUBLISHED",
      isDemo: true,
      isFeatured: true,
      priceCents: 9900,
      accessType: "UNLIMITED",
      categoryId: ai.id,
      imageKey: "/images/demo/course-ai.svg",
      certificateEnabled: true,
      certMinProgress: 100,
      audience: JSON.stringify(["Мениджъри и собственици", "Екипи, които искат да автоматизират рутинни задачи"]),
      outcomes: JSON.stringify(["Да откриете задачи, подходящи за AI", "Да оцените рисковете", "Да планирате пилотен проект"]),
      skills: JSON.stringify(["Оценка на AI инструменти", "Планиране на пилотен проект"]),
      includes: JSON.stringify(["4 кратки урока", "Сертификат при завършване (DEMO)", "Неограничен достъп"]),
      prerequisites: JSON.stringify(["Основна компютърна грамотност"]),
      completionRule: "Завършете всички уроци, за да получите сертификат.",
      publishedAt: new Date(now.getTime() - 2000),
      popularity: 4,
      noIndex: true,
      instructors: { create: { instructorId: instructor.id } },
      faqs: { create: [{ question: "Признат ли е сертификатът?", answer: "Не. Сертификатът е демонстрационен и удостоверява само завършване на онлайн обучението в академията.", sortOrder: 0 }] },
    },
  });
  const c3s1 = await db.courseSection.create({ data: { courseId: c3.id, title: "Модул 1: Възможности", sortOrder: 0 } });
  const c3s2 = await db.courseSection.create({ data: { courseId: c3.id, title: "Модул 2: Внедряване", sortOrder: 1 } });
  await db.lesson.create({ data: { sectionId: c3s1.id, slug: "kakvo-mozhe-ai-dnes", title: "Какво може AI днес", summary: "Безплатен преглед.", content: lessonText("Какво може AI днес"), sortOrder: 0, isPreview: true, ...videoLesson(32) } });
  await db.lesson.create({ data: { sectionId: c3s1.id, slug: "podhodyashti-zadachi", title: "Подходящи задачи", summary: "Демо текстов урок.", content: lessonText("Подходящи задачи"), type: "TEXT", durationSeconds: 360, sortOrder: 1 } });
  await db.lesson.create({ data: { sectionId: c3s2.id, slug: "riskove-i-pravila", title: "Рискове и правила", summary: "Демо урок с видео.", content: lessonText("Рискове и правила"), sortOrder: 0, ...videoLesson(32) } });
  await db.lesson.create({ data: { sectionId: c3s2.id, slug: "piloten-proekt", title: "Пилотен проект", summary: "Демо урок със задача.", content: lessonText("Пилотен проект"), type: "EXERCISE", durationSeconds: 420, sortOrder: 1, exercise: "Опишете една повтаряща се задача във Вашия бизнес, която бихте тествали с AI инструмент." } });

  // ── Демо програма и модул ──
  const demoModule = await db.module.create({
    data: {
      slug: "demo-digitalen-rastezh",
      title: "ДЕМО | Модул „Дигитален растеж“",
      summary: "Демонстрационен учебен модул, който обединява трите демо курса.",
      status: "PUBLISHED",
      isDemo: true,
      courses: { create: [{ courseId: c1.id, sortOrder: 0 }, { courseId: c2.id, sortOrder: 1 }, { courseId: c3.id, sortOrder: 2 }] },
    },
  });
  await db.program.create({
    data: {
      slug: "demo-digitalen-rastezh-za-malkiya-biznes",
      title: "ДЕМО | Дигитален растеж за малкия бизнес",
      summary: "Демонстрационна учебна програма, съставена от трите демо курса.",
      description: "Тази **демо програма** показва как няколко курса се подреждат в учебен план с модули. Не е реално обучение.",
      outcomes: JSON.stringify(["Ясна последователност от курсове", "Учебен план по модули", "Форма за кандидатстване"]),
      audience: "Собственици на малък бизнес, които искат структуриран път на обучение.",
      imageKey: "/images/demo/program.svg",
      status: "PUBLISHED",
      isDemo: true,
      applicationsOpen: true,
      modules: { create: { moduleId: demoModule.id, sortOrder: 0 } },
    },
  });

  // ── Демо промокод и кампания ──
  await db.coupon.upsert({
    where: { code: "DEMO10" },
    create: { code: "DEMO10", description: "Демо промокод −10% за тестови покупки", discountType: "PERCENT", discountValue: 10, perUserLimit: 5, maxRedemptions: 100, isDemo: true },
    update: {},
  });
  const campaign = await db.campaign.create({ data: { name: "ДЕМО кампания: повече клиенти", utmCampaign: "demo-poveche-klienti", isDemo: true, description: "Демонстрационна кампания за проверка на UTM статистиката." } });

  // ── Демо маркетингова фуния за втория курс ──
  const lp = await db.landingPage.create({
    data: {
      slug: "demo-poveche-klienti",
      kind: "LP",
      name: "ДЕМО фуния: Как да привличаме повече клиенти",
      headline: "Плащате за реклама, а телефонът мълчи?",
      subheadline: "Демонстрационна страница: проследете пътя от рекламата до запитването и открийте къде губите клиенти.",
      accent: "blue",
      status: "PUBLISHED",
      isDemo: true,
      courseId: c2.id,
      campaignId: campaign.id,
      seoTitle: "ДЕМО | Повече клиенти от рекламата",
      seoDescription: "Демонстрационна маркетингова страница на BDS Academy.",
      publishedAt: now,
    },
  });
  const sections: { type: string; title?: string; data: unknown }[] = [
    { type: "PROBLEM", title: "Звучи ли Ви познато?", data: { items: ["Рекламата носи посещения, но не и обаждания.", "Не знаете на коя стъпка клиентите се отказват.", "Всяка седмица променяте нещо, без да знаете дали помага."] } },
    { type: "BENEFITS", title: "Какво ще получите", data: { items: ["Ясна карта на пътя на клиента", "Списък с първите поправки", "План за една промяна седмично"] } },
    { type: "CURRICULUM", title: "Учебна програма", data: {} },
    { type: "INCLUDES", title: "Какво включва курсът", data: {} },
    { type: "INSTRUCTOR", title: "Преподавател", data: {} },
    { type: "FAQ", title: "Въпроси", data: { items: [{ q: "Това реален курс ли е?", a: "Не — това е демонстрационна страница за проверка на маркетинговата фуния." }, { q: "Ще ми бъдат ли взети пари?", a: "Не. Плащането е само тестово." }] } },
    { type: "PRICING", title: "Запишете се", data: { note: "Тестово плащане — нищо не се таксува." } },
    { type: "CTA", title: "Готови ли сте да започнете?", data: { text: "Регистрирайте се и продължете директно към плащането.", button: "Запиши се" } },
  ];
  for (const [i, s] of sections.entries()) {
    await db.landingPageSection.create({ data: { landingPageId: lp.id, type: s.type, title: s.title, data: JSON.stringify(s.data), sortOrder: i } });
  }
  const snapshot = await db.landingPage.findUniqueOrThrow({ where: { id: lp.id }, include: { sections: { orderBy: { sortOrder: "asc" } } } });
  await db.landingPage.update({
    where: { id: lp.id },
    data: { publishedJson: JSON.stringify({ headline: snapshot.headline, subheadline: snapshot.subheadline, body: snapshot.body, sections: snapshot.sections }) },
  });

  console.log("• Създадени: 3 демо курса, 1 демо програма, 1 демо модул, 1 демо фуния, промокод DEMO10.");
}

async function seedAccounts() {
  // E2E тестовете пишат в собствен файл, за да не презапишат локалния LOCAL_ACCESS.txt
  const accessFile = process.env.LOCAL_ACCESS_FILE ? path.resolve(ROOT, process.env.LOCAL_ACCESS_FILE) : path.join(ROOT, "LOCAL_ACCESS.txt");
  const accounts = [
    { email: "owner@example.test", firstName: "Демо", lastName: "Собственик", role: "OWNER" as const },
    { email: "student@example.test", firstName: "Демо", lastName: "Курсист", role: "STUDENT" as const },
    { email: "purchased@example.test", firstName: "Демо", lastName: "Купувач", role: "STUDENT" as const },
  ];
  const created: { email: string; password: string; role: string }[] = [];
  for (const a of accounts) {
    const existing = await db.user.findUnique({ where: { email: a.email } });
    if (existing) continue;
    const pw = password();
    await db.user.create({
      data: {
        ...a,
        passwordHash: await argon(pw),
        emailVerifiedAt: new Date(),
        isDemo: true,
        preference: { create: {} },
        consents: { create: [{ type: "TERMS", granted: true, documentVersion: "1.0", source: "seed" }, { type: "PRIVACY", granted: true, documentVersion: "1.0", source: "seed" }] },
      },
    });
    created.push({ email: a.email, password: pw, role: a.role });
  }

  // Демо покупка + прогрес за purchased@example.test
  const buyer = await db.user.findUniqueOrThrow({ where: { email: "purchased@example.test" } });
  const course = await db.course.findUnique({ where: { slug: DEMO_SLUGS[1] }, include: { sections: { include: { lessons: { orderBy: { sortOrder: "asc" } } }, orderBy: { sortOrder: "asc" } } } });
  const hasOrder = await db.order.count({ where: { userId: buyer.id } });
  if (course && !hasOrder) {
    const year = new Date().getUTCFullYear();
    const counter = await db.orderCounter.upsert({ where: { year }, create: { year, value: 1 }, update: { value: { increment: 1 } } });
    const paidAt = new Date(Date.now() - 3 * 24 * 3600_000);
    const order = await db.order.create({
      data: {
        number: `BDS-${year}-${String(counter.value).padStart(6, "0")}`,
        userId: buyer.id,
        status: "PAID",
        subtotalCents: 4900,
        totalCents: 4900,
        idempotencyKey: `seed-${randomUUID()}`,
        isDemo: true,
        provider: "mock",
        customerName: "Демо Купувач",
        customerEmail: buyer.email,
        termsVersion: "1.0",
        paidAt,
        createdAt: paidAt,
        items: { create: { courseId: course.id, titleSnapshot: course.title, unitPriceCents: 4900, totalCents: 4900, accessSnapshot: JSON.stringify({ accessType: "DAYS", accessDays: 60, accessEndsAt: null }) } },
        history: { create: [{ toStatus: "PENDING", note: "Демо поръчка (seed)" }, { fromStatus: "PENDING", toStatus: "PAID", note: "Демо плащане (seed)" }] },
        payments: { create: { provider: "mock", providerTransactionId: `mock_seed_${randomUUID()}`, status: "SUCCEEDED", amountCents: 4900, method: "mock" } },
      },
    });
    const access = await db.courseAccess.create({
      data: { userId: buyer.id, courseId: course.id, source: "PURCHASE", startsAt: paidAt, expiresAt: new Date(paidAt.getTime() + 60 * 24 * 3600_000), orderId: order.id, reason: `Поръчка ${order.number}` },
    });
    await db.courseAccessEvent.create({ data: { accessId: access.id, action: "GRANTED", reason: "Демо покупка (seed)", newExpiresAt: access.expiresAt } });
    const lessons = course.sections.flatMap((s) => s.lessons);
    await db.lessonProgress.create({ data: { userId: buyer.id, lessonId: lessons[0].id, percent: 100, watchedSeconds: lessons[0].durationSeconds, positionSeconds: lessons[0].durationSeconds, completedAt: new Date() } });
    await db.lessonProgress.create({ data: { userId: buyer.id, lessonId: lessons[1].id, percent: 40, watchedSeconds: 19, positionSeconds: 19 } });
    await db.courseProgress.create({ data: { userId: buyer.id, courseId: course.id, percent: 25, lastLessonId: lessons[1].id } });
    await db.studentNote.create({ data: { userId: buyer.id, lessonId: lessons[1].id, body: "Да проверя формата за контакт на мобилен телефон.", timestampSeconds: 12 } });
    await db.notification.create({ data: { userId: buyer.id, type: "ACCESS_GRANTED", title: `Имате достъп до „${course.title}“`, linkUrl: `/learn/${course.slug}` } });
  }

  if (created.length) {
    const port = process.env.PORT ?? "3000";
    const base = process.env.APP_URL ?? `http://localhost:${port}`;
    const lines = [
      "BDS ACADEMY — ЛОКАЛЕН ДОСТЪП (само за този компютър, НЕ се качва в Git)",
      `Генерирано: ${new Date().toISOString()}`,
      "",
      `Сайт:                ${base}`,
      `Административен панел: ${base}/admin`,
      `Демо курс (платен):   ${base}/courses/${DEMO_SLUGS[1]}`,
      `Демо фуния:           ${base}/lp/demo-poveche-klienti`,
      `Демо промокод:        DEMO10 (−10%, само за тестови покупки)`,
      "",
      "АКАУНТИ (паролите са генерирани случайно при първото изпълнение на seed):",
      ...created.map((c) => `  ${c.role.padEnd(8)} ${c.email.padEnd(26)} парола: ${c.password}`),
      "",
      "ДВУФАКТОРНА АВТЕНТИКАЦИЯ (MFA) ЗА СОБСТВЕНИКА:",
      "  1. Влезте като owner@example.test.",
      "  2. Отворете Табло → Сигурност (/dashboard/security).",
      "  3. Сканирайте QR кода с приложение за удостоверяване (Google Authenticator, 1Password, Authy).",
      "  4. Въведете 6-цифрения код и запазете резервните кодове на сигурно място.",
      "  MFA е задължителна за администраторите в production.",
      "",
      "ТЕСТОВО ПЛАЩАНЕ: при checkout изберете „Тестово плащане“ и резултат (успешно, неуспешно, отказано, изчакващо).",
      "Не се използват реални карти и не се изпращат реални имейли (виж Админ → Система → Имейл настройки → Локални писма).",
    ];
    if (await exists(accessFile)) {
      const prev = await readFile(accessFile, "utf8");
      await writeFile(accessFile, `${prev}\n\n--- Нови акаунти ---\n${lines.join("\n")}\n`, "utf8");
    } else {
      await writeFile(accessFile, lines.join("\n") + "\n", "utf8");
    }
    try {
      await chmod(accessFile, 0o600);
      if (process.platform === "win32") {
        const user = process.env.USERNAME;
        if (user) execSync(`icacls "${accessFile}" /inheritance:r /grant:r "${user}:F"`, { stdio: "ignore" });
      }
    } catch {
      console.warn("• Неуспешно ограничаване на правата на LOCAL_ACCESS.txt — ограничете ги ръчно.");
    }
    console.log(`• Създадени акаунти: ${created.map((c) => c.email).join(", ")} → паролите са в LOCAL_ACCESS.txt`);
  } else {
    console.log("• Локалните акаунти вече съществуват — паролите не са променени.");
  }
}

async function main() {
  guard();
  await mkdir(STORAGE, { recursive: true });
  await ensureSettings();
  await ensureCategories();
  await ensurePages();
  await seedDemoContent();
  await seedAccounts();
  console.log("✓ Seed приключи успешно.");
}

main()
  .catch((e) => {
    console.error("✗ Seed грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

