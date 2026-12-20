import { NextResponse } from "next/server";
import { hasValidEventsSecret } from "@/lib/auth";
import { UnknownLeadError, findLead, addLead, recordEvent } from "@/lib/store";
import type { EventType, LeadEventInput } from "@/lib/types";

export const dynamic = "force-dynamic";

// Intake for buying signals. Callers: pbrealestatepros.com, palmbeachrentalpros.com,
// and GoHighLevel workflow webhooks. Secured with a shared secret (header
// `x-hobson-secret: <EVENTS_SECRET>` or `Authorization: Bearer <EVENTS_SECRET>`).
//
// Body (JSON). Identify the lead with ANY of leadId / contactId / email / phone:
//   { "type": "view" | "share" | "mortgage-prequal" | "lead",
//     "contactId": "...", "email": "...", "phone": "...", "name": "...",
//     "propertyId": "...", "propertyLabel": "14 Boca Bridges Way",
//     "site": "pbrealestatepros.com", "sharedWith": "a friend", "at": "2026-12-20T14:00:00Z" }
// GoHighLevel-style keys (contact_id, full_name, contact.{id,email,phone,name}) are accepted too.
// type "lead" just creates/updates the lead record, no activity.

const TYPE_ALIASES: Record<string, EventType | "lead"> = {
  view: "view",
  viewed: "view",
  property_view: "view",
  share: "share",
  shared: "share",
  "mortgage-prequal": "mortgage-prequal",
  mortgage_prequal: "mortgage-prequal",
  prequal: "mortgage-prequal",
  "mortgage prequal": "mortgage-prequal",
  lead: "lead",
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function parseAt(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
  if (typeof v === "string") {
    const t = Date.parse(v);
    if (Number.isFinite(t)) return t;
  }
  return undefined;
}

export async function POST(request: Request) {
  if (!process.env.EVENTS_SECRET?.trim()) return NextResponse.json({ error: "EVENTS_SECRET is not set" }, { status: 503 });
  if (!hasValidEventsSecret(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const contact = (typeof body.contact === "object" && body.contact) || {};
  const type = TYPE_ALIASES[String(body.type ?? "").toLowerCase()];
  if (!type) return NextResponse.json({ error: "type must be view, share, mortgage-prequal or lead" }, { status: 400 });

  const ref = {
    leadId: str(body.leadId),
    contactId: str(body.contactId) ?? str(body.contact_id) ?? str((contact as Record<string, unknown>).id),
    email: str(body.email) ?? str((contact as Record<string, unknown>).email),
    phone: str(body.phone) ?? str((contact as Record<string, unknown>).phone),
    name: str(body.name) ?? str(body.full_name) ?? str((contact as Record<string, unknown>).name),
  };
  if (!ref.leadId && !ref.contactId && !ref.email && !ref.phone) {
    return NextResponse.json({ error: "Identify the lead with leadId, contactId, email or phone" }, { status: 400 });
  }

  try {
    if (type === "lead") {
      let id = await findLead(ref);
      let created = false;
      if (!id) {
        const lead = await addLead({ name: ref.name || "New lead", phone: ref.phone ?? "", email: ref.email, contactId: ref.contactId, location: "Unknown area" });
        id = lead.id;
        created = true;
      }
      return NextResponse.json({ ok: true, leadId: id, created });
    }

    const propertyLabel = str(body.propertyLabel) ?? str(body.property);
    const propertyId = str(body.propertyId) ?? (propertyLabel ? slug(propertyLabel) : undefined);
    if (type !== "mortgage-prequal" && !propertyId) {
      return NextResponse.json({ error: "propertyId or propertyLabel is required for view and share" }, { status: 400 });
    }

    const input: LeadEventInput = {
      ...ref,
      type,
      propertyId,
      propertyLabel,
      site: str(body.site),
      sharedWith: str(body.sharedWith),
      at: parseAt(body.at ?? body.occurredAt),
    };
    const { lead, created } = await recordEvent(input);
    return NextResponse.json({ ok: true, leadId: lead.id, created, status: lead.status });
  } catch (e) {
    if (e instanceof UnknownLeadError) return NextResponse.json({ error: "Unknown lead" }, { status: 404 });
    console.error("events intake failed", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
