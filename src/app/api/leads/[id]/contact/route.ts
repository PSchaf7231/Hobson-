import { NextResponse } from "next/server";
import { logAction } from "@/lib/store";
import type { ContactType } from "@/lib/types";

export const dynamic = "force-dynamic";

// Records a completed call or text (confirmed in the app) and writes a note back to GoHighLevel.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json().catch(() => null);
  const type = body?.type;

  if (type !== "call" && type !== "text") {
    return NextResponse.json({ error: "type must be 'call' or 'text'" }, { status: 400 });
  }
  const detail = typeof body?.detail === "string" ? body.detail.slice(0, 500) : undefined;

  const result = await logAction(params.id, type as ContactType, detail);
  if (!result) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  return NextResponse.json({ lead: result.lead, ghl: result.ghl });
}
