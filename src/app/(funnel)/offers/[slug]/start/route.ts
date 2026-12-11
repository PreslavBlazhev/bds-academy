import type { NextRequest } from "next/server";
import { startFromLanding } from "@/features/funnels/start";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  return startFromLanding(req, (await params).slug, "OFFER");
}
