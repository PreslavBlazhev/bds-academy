import { NextResponse } from "next/server";
import { Readable } from "node:stream";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", pdf: "application/pdf" };

/** Публични качени файлове (изображения на курсове, лого). Само зоната storage/public. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const parts = (await params).key;
  const key = ["public", ...parts].join("/");
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const type = TYPES[ext];
  if (!type) return new NextResponse("Not found", { status: 404 });
  const size = await storage.size(key).catch(() => null);
  if (size == null) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Readable.toWeb(storage.stream(key) as Readable) as ReadableStream, {
    headers: { "Content-Type": type, "Content-Length": String(size), "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
