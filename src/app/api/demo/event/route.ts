import { NextResponse } from "next/server";
import { isDemoMode, recordEvent } from "@/lib/store";
import type { EventType } from "@/lib/types";

export const dynamic = "force-dynamic";

// Simulated activity for the on-screen demo buttons. Only exists in DEMO mode
// (no DATABASE_URL), so it can never write fake events into the real database.
export async function POST(request: Request) {
  if (!(await isDemoMode())) return NextResponse.json({ error: "Demo controls are off" }, { status: 404 });
  const body = await request.json().catch(() => null);
  const type = body?.type as EventType;
  if (!body || typeof body.leadId !== "string" || !["view", "share", "mortgage-prequal"].includes(type)) {
    return NextResponse.json({ error: "Invalid demo event" }, { status: 400 });
  }
  await recordEvent({
    leadId: body.leadId,
    type,
    propertyId: String(body.propertyId ?? ""),
    propertyLabel: String(body.propertyLabel ?? ""),
    site: "demo",
    sharedWith: type === "share" ? "a friend" : undefined,
  });
  return NextResponse.json({ ok: true });
}
