import { NextResponse } from "next/server";
import { getHotLeads, isDemoMode } from "@/lib/store";

export const dynamic = "force-dynamic";

// The morning brief: at most 3 hot leads, most urgent first.
export async function GET() {
  const [leads, demo] = await Promise.all([getHotLeads(), isDemoMode()]);
  return NextResponse.json({ leads, demo });
}
