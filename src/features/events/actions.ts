"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { notify } from "@/services/notifications";

/** Записване за безплатно събитие (платените се продават като курс). */
export async function registerEventAction(fd: FormData) {
  const eventId = z.string().min(5).max(40).parse(fd.get("eventId"));
  const back = String(fd.get("back") ?? "/calendar");
  const safeBack = back.startsWith("/") && !back.startsWith("//") ? back : "/calendar";
  const user = await getCurrentUser();
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(safeBack)}`);
  const ev = await db.event.findUnique({ where: { id: eventId }, include: { _count: { select: { registrations: true } } } });
  if (!ev || ev.status !== "PUBLISHED" || ev.startsAt < new Date()) redirect(`${safeBack}?error=${encodeURIComponent("Записването не е възможно.")}`);
  if (ev.priceCents > 0) redirect(`${safeBack}?error=${encodeURIComponent("Това събитие е платено.")}`);
  if (fd.get("op") === "cancel") {
    await db.eventRegistration.deleteMany({ where: { eventId, userId: user.id } });
  } else {
    if (ev.capacity && ev._count.registrations >= ev.capacity) redirect(`${safeBack}?error=${encodeURIComponent("Няма свободни места.")}`);
    await db.eventRegistration.upsert({ where: { eventId_userId: { eventId, userId: user.id } }, create: { eventId, userId: user.id }, update: {} });
    await notify(user.id, { type: "EVENT_REGISTERED", title: `Записахте се за „${ev.title}“`, linkUrl: safeBack });
  }
  revalidatePath(safeBack);
  redirect(safeBack);
}
