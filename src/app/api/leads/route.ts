import { NextResponse } from "next/server";
import { addLead, getLeads, getStats, isDemoMode } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const leads = await getLeads();
  const stats = await getStats(leads);
  return NextResponse.json({ leads, stats, demo: await isDemoMode() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  if (!body || typeof body.name !== "string" || !body.name.trim() || typeof body.phone !== "string" || !body.phone.trim()) {
    return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });
  }

  const lead = await addLead({
    name: body.name.trim(),
    phone: body.phone.trim(),
    email: typeof body.email === "string" && body.email.trim() ? body.email.trim() : undefined,
    contactId: typeof body.contactId === "string" && body.contactId.trim() ? body.contactId.trim() : undefined,
    location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : "Unknown area",
    priceRange: typeof body.priceRange === "string" ? body.priceRange.trim() : undefined,
  });

  return NextResponse.json({ lead }, { status: 201 });
}
