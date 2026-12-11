import Link from "next/link";
import { db } from "@/lib/db";

/** Промоционален банер от админа (Маркетинг → Промоционални банери). Показва се само активен. */
export async function AnnouncementBar() {
  const now = new Date();
  const banner = await db.banner.findFirst({
    where: { isActive: true, OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { updatedAt: "desc" },
  });
  if (!banner) return null;
  const href = banner.linkUrl && banner.linkUrl.startsWith("/") ? banner.linkUrl : null;
  return (
    <div className="bg-brand-deep text-white">
      <p className="mx-auto max-w-[1240px] px-5 py-2 text-center text-sm">
        {banner.text}
        {href && (
          <Link href={href} className="ml-2 font-semibold underline underline-offset-2 hover:no-underline">
            {banner.linkLabel || "Научи повече"}
          </Link>
        )}
      </p>
    </div>
  );
}
