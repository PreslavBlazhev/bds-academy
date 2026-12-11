import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { rateLimit } from "@/lib/security/rate-limit";
import { securityEvent } from "@/services/audit";

export const runtime = "nodejs";

/** Експорт на личните данни (GDPR чл. 15/20). Без пароли, хешове, токени и MFA секрети. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const rl = await rateLimit("export", user.id, 5, 3600);
  if (!rl.ok) return new NextResponse("Too many requests", { status: 429 });
  const data = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      email: true, firstName: true, lastName: true, role: true, emailVerifiedAt: true, createdAt: true, lastLoginAt: true,
      preference: { select: { emailNotifications: true, courseReminders: true, marketingEmails: true, locale: true } },
      consents: { select: { type: true, granted: true, documentVersion: true, source: true, createdAt: true } },
      courseAccesses: { select: { status: true, startsAt: true, expiresAt: true, source: true, course: { select: { title: true, slug: true } } } },
      courseProgress: { select: { percent: true, startedAt: true, completedAt: true, course: { select: { title: true } } } },
      lessonProgress: { select: { percent: true, positionSeconds: true, completedAt: true, lesson: { select: { title: true } } } },
      notes: { select: { body: true, createdAt: true, lesson: { select: { title: true } } } },
      quizAttempts: { select: { scorePercent: true, passed: true, status: true, submittedAt: true, quiz: { select: { title: true } } } },
      certificates: { select: { code: true, courseTitle: true, issuedAt: true, revokedAt: true } },
      orders: { select: { number: true, status: true, totalCents: true, currency: true, createdAt: true, items: { select: { titleSnapshot: true, unitPriceCents: true } } } },
      favorites: { select: { course: { select: { title: true } } } },
      notifications: { select: { title: true, createdAt: true, readAt: true } },
    },
  });
  await securityEvent({ userId: user.id, type: "DATA_EXPORTED" });
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), note: "Експорт на лични данни от BDS Academy", data }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="bds-academy-moite-danni.json"`, "Cache-Control": "no-store" },
  });
}
