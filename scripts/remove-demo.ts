// npm run demo:remove                 — показва какво ще бъде премахнато (нищо не се променя)
// npm run demo:remove -- --yes        — премахва демо съдържанието (курсове, програма, фуния, поръчки, сертификати, файлове)
// npm run demo:remove -- --yes --include-users — премахва и демо акаунтите (само ако има друг активен собственик)
//
// Премахват се САМО записи с флаг isDemo (и зависимите от тях). Реалните данни не се докосват.
// Преди промяна се прави автоматичен архив в backups/.
import { execFileSync } from "node:child_process";
import { rm } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const yes = process.argv.includes("--yes");
const withUsers = process.argv.includes("--include-users");
const db = new PrismaClient();

async function main() {
  const demoCourses = (await db.course.findMany({ where: { isDemo: true }, select: { id: true } })).map((c) => c.id);
  const demoOrders = await db.order.findMany({ where: { OR: [{ isDemo: true }, { items: { some: { courseId: { in: demoCourses } } } }] }, select: { id: true } });
  const orderIds = demoOrders.map((o) => o.id);
  const demoUsers = withUsers ? await db.user.findMany({ where: { isDemo: true }, select: { id: true, email: true, role: true } }) : [];

  const plan = {
    "Курсове": demoCourses.length,
    "Поръчки (вкл. плащания и възстановявания)": orderIds.length,
    "Сертификати": await db.certificate.count({ where: { OR: [{ isDemo: true }, { courseId: { in: demoCourses } }] } }),
    "Достъпи до демо курсове": await db.courseAccess.count({ where: { courseId: { in: demoCourses } } }),
    "Програми": await db.program.count({ where: { isDemo: true } }),
    "Модули": await db.module.count({ where: { isDemo: true } }),
    "Фунии": await db.landingPage.count({ where: { isDemo: true } }),
    "Кампании": await db.campaign.count({ where: { isDemo: true } }),
    "Промокодове": await db.coupon.count({ where: { isDemo: true } }),
    "Пакети": await db.bundle.count({ where: { isDemo: true } }),
    "Събития": await db.event.count({ where: { isDemo: true } }),
    "Ресурси": await db.resource.count({ where: { isDemo: true } }),
    "Преподаватели": await db.instructor.count({ where: { isDemo: true } }),
    "Файлове": await db.mediaAsset.count({ where: { isDemo: true } }),
    "Демо акаунти": demoUsers.length,
  };
  console.log("Демо съдържание:");
  for (const [k, v] of Object.entries(plan)) console.log(`  ${k}: ${v}`);

  if (withUsers && demoUsers.some((u) => u.role === "OWNER")) {
    const realOwners = await db.user.count({ where: { role: "OWNER", isDemo: false, status: "ACTIVE" } });
    if (realOwners === 0) {
      console.error("\nОтказано: няма друг активен собственик (OWNER). Създайте реален собственик, преди да премахнете демо акаунтите.");
      process.exit(1);
    }
  }
  if (!yes) {
    console.log("\nНищо не е променено. Добавете --yes, за да премахнете изброеното.");
    return;
  }

  console.log("\nАрхив преди промяната…");
  execFileSync(process.execPath, [path.join("scripts", "db-backup.mjs")], { stdio: "inherit" });

  const media = await db.mediaAsset.findMany({ where: { isDemo: true }, select: { storageKey: true } });
  const lps = (await db.landingPage.findMany({ where: { isDemo: true }, select: { id: true } })).map((l) => l.id);
  await db.$transaction(async (tx) => {
    await tx.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.refund.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.order.deleteMany({ where: { id: { in: orderIds } } });
    await tx.certificate.deleteMany({ where: { OR: [{ isDemo: true }, { courseId: { in: demoCourses } }] } });
    await tx.courseAccess.deleteMany({ where: { courseId: { in: demoCourses } } });
    await tx.campaignEvent.deleteMany({ where: { OR: [{ landingPageId: { in: lps } }, { courseId: { in: demoCourses } }, { campaign: { isDemo: true } }] } });
    await tx.landingPage.deleteMany({ where: { isDemo: true } });
    await tx.campaign.deleteMany({ where: { isDemo: true } });
    await tx.couponRedemption.deleteMany({ where: { coupon: { isDemo: true } } });
    await tx.coupon.deleteMany({ where: { isDemo: true } });
    await tx.bundleCourse.deleteMany({ where: { OR: [{ courseId: { in: demoCourses } }, { bundle: { isDemo: true } }] } });
    await tx.bundle.deleteMany({ where: { isDemo: true } });
    await tx.cartItem.deleteMany({ where: { courseId: { in: demoCourses } } });
    await tx.event.deleteMany({ where: { isDemo: true } });
    await tx.resource.deleteMany({ where: { isDemo: true } });
    await tx.program.deleteMany({ where: { isDemo: true } });
    await tx.module.deleteMany({ where: { isDemo: true } });
    await tx.lessonResource.deleteMany({ where: { lesson: { section: { courseId: { in: demoCourses } } } } });
    await tx.course.deleteMany({ where: { id: { in: demoCourses } } });
    await tx.lessonResource.deleteMany({ where: { media: { isDemo: true } } });
    await tx.mediaAsset.deleteMany({ where: { isDemo: true } });
    await tx.instructor.deleteMany({ where: { isDemo: true } });
    if (withUsers) {
      const ids = demoUsers.map((u) => u.id);
      await tx.payment.deleteMany({ where: { order: { userId: { in: ids } } } });
      await tx.refund.deleteMany({ where: { order: { userId: { in: ids } } } });
      await tx.order.deleteMany({ where: { userId: { in: ids } } });
      await tx.certificate.deleteMany({ where: { userId: { in: ids } } });
      await tx.user.deleteMany({ where: { id: { in: ids } } });
    }
  }, { timeout: 60_000 });

  const root = path.resolve(process.env.STORAGE_DIR ?? "storage");
  for (const m of media) {
    const full = path.resolve(root, m.storageKey);
    if (full.startsWith(root + path.sep)) await rm(full, { force: true });
  }
  console.log("\nДемо съдържанието е премахнато.");
  if (withUsers) console.log("Демо акаунтите са изтрити. Изтрийте и файла LOCAL_ACCESS.txt.");
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
