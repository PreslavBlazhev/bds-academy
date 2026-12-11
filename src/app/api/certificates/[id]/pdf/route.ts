import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { renderCertificatePdf } from "@/services/certificates";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const cert = await db.certificate.findUnique({ where: { id } });
  if (!cert || (cert.userId !== user.id && !can(user.role, "certificates.manage"))) return new NextResponse("Not found", { status: 404 });
  if (cert.revokedAt && cert.userId === user.id) return new NextResponse("Сертификатът е отменен.", { status: 410 });
  const pdf = await renderCertificatePdf(cert.id);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="sertifikat-${cert.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
