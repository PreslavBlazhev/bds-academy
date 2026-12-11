import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storageRoot } from "@/lib/storage";

/** Преглед на локално записан имейл. Показва се в sandbox без скриптове. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "settings.operational")) return new NextResponse("Forbidden", { status: 403 });
  const log = await db.emailLog.findUnique({ where: { id: (await params).id } });
  if (!log?.previewKey) return new NextResponse("Not found", { status: 404 });
  if (!/^[0-9]+-[0-9a-f-]{36}\.html$/.test(log.previewKey)) return new NextResponse("Not found", { status: 404 });
  const html = await readFile(path.join(storageRoot(), "mail", log.previewKey), "utf8").catch(() => null);
  if (!html) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; sandbox", "Cache-Control": "no-store" } });
}
