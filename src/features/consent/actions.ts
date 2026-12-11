"use server";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";

/** Записва история на съгласието (за влезли потребители — с връзка към профила). */
export async function recordConsentAction(analytics: boolean, marketing: boolean) {
  const user = await getCurrentUser();
  if (!user) return;
  await db.consentRecord.createMany({
    data: [
      { userId: user.id, type: "COOKIES_ANALYTICS", granted: !!analytics, source: "cookie-banner" },
      { userId: user.id, type: "COOKIES_MARKETING", granted: !!marketing, source: "cookie-banner" },
    ],
  });
}
