import { getDb } from "./db";
import { postNote } from "./ghl";
import { AGENT_FIRST_NAME } from "./config";
import { evaluateHot, rankHot, type HotResult, type RuleEvent } from "./hot";
import { generateHobsonNote, generateTextOptions } from "./texts";
import { timeAgo } from "./time";
import type {
  ContactType,
  EventType,
  HobsonAlert,
  Lead,
  LeadCreateInput,
  LeadEventInput,
  LeadStage,
  SignalTrigger,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const WARM_WINDOW_MS = 2 * DAY_MS;
const HISTORY_DAYS = 30;

interface LeadRow {
  id: string;
  ghl_contact_id: string | null;
  name: string;
  phone: string;
  email: string | null;
  location: string;
  price_range: string;
  intent_tag: string | null;
  stage: LeadStage;
  created_ms: number;
}
interface EventRow {
  lead_id: string;
  type: EventType;
  property_id: string;
  property_label: string;
  shared_with: string | null;
  at_ms: number;
}
interface ActionRow {
  lead_id: string;
  type: ContactType;
  at_ms: number;
}

const LEAD_COLS = `id, ghl_contact_id, name, phone, email, location, price_range, intent_tag, stage, (extract(epoch from created_at)*1000)::float8 AS created_ms`;

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function digitsOf(phone: string | undefined | null) {
  return (phone ?? "").replace(/\D/g, "").slice(-10);
}

function hydrate(row: LeadRow, events: EventRow[], lastAction: ActionRow | undefined, now: number): { lead: Lead; hot: HotResult } {
  const ruleEvents: RuleEvent[] = events.map((e) => ({
    type: e.type,
    propertyId: e.property_id,
    propertyLabel: e.property_label,
    at: Number(e.at_ms),
  }));
  const lastActionAt = lastAction ? Number(lastAction.at_ms) : null;
  const hot = evaluateHot(ruleEvents, lastActionAt, now);

  const mine = events.map((e) => ({ ...e, at: Number(e.at_ms) })).sort((a, b) => a.at - b.at);
  const views = mine.filter((e) => e.type === "view");
  const shares = mine.filter((e) => e.type === "share");
  const prequals = mine.filter((e) => e.type === "mortgage-prequal");
  const lastEventAt = mine.length ? mine[mine.length - 1].at : null;
  const createdAt = Number(row.created_ms);
  const lastActiveAt = Math.max(createdAt, lastEventAt ?? 0, lastActionAt ?? 0);

  const trigger: SignalTrigger | null = hot.trigger;
  const status: Lead["status"] = hot.hot ? "hot" : lastEventAt && now - lastEventAt <= WARM_WINDOW_MS ? "warm" : "new";

  const parts: string[] = [];
  if (views.length) parts.push(`${views.length} view${views.length === 1 ? "" : "s"}`);
  if (shares.length) parts.push(`${shares.length} share${shares.length === 1 ? "" : "s"}`);
  if (prequals.length) parts.push("tapped mortgage pre-qual");
  parts.push(lastEventAt ? `active ${timeAgo(lastEventAt, now)}` : "no site activity yet");

  const latestLabel = [...mine].reverse().find((e) => e.property_label)?.property_label;
  const noteTrigger: SignalTrigger = trigger ?? "manual";
  const label = hot.propertyLabel ?? latestLabel ?? null;

  const lead: Lead = {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    ghlContactId: row.ghl_contact_id,
    location: row.location,
    priceRange: row.price_range,
    intentTag: latestLabel ? `${latestLabel} - Buyer` : row.intent_tag ? `${row.intent_tag} - Buyer` : `${row.location} - Buyer`,
    thumbnailInitials: initials(row.name),
    stage: row.stage,
    status,
    activitySummary: parts.join(" · "),
    hobsonNote: generateHobsonNote(row, noteTrigger, label),
    textOptions: generateTextOptions(row, noteTrigger, label),
    triggeredBy: trigger,
    triggerPropertyLabel: hot.propertyLabel,
    viewEvents: views.map((e) => ({ propertyId: e.property_id, propertyLabel: e.property_label, at: e.at })),
    shareEvents: shares.map((e) => ({ propertyId: e.property_id, propertyLabel: e.property_label, sharedWith: e.shared_with ?? undefined, at: e.at })),
    prequalEvents: prequals.map((e) => ({ propertyId: e.property_id, propertyLabel: e.property_label, at: e.at })),
    lastActiveAt,
    createdAt,
    becameHotAt: hot.triggeredAt,
    lastContactType: lastAction?.type ?? null,
    lastContactedAt: lastActionAt,
  };
  return { lead, hot };
}

async function loadAll(now: number = Date.now()) {
  const db = await getDb();
  const since = new Date(now - HISTORY_DAYS * DAY_MS).toISOString();
  const [leadRes, eventRes, actionRes] = await Promise.all([
    db.query<LeadRow>(`SELECT ${LEAD_COLS} FROM leads`),
    db.query<EventRow>(
      `SELECT lead_id, type, property_id, property_label, shared_with, (extract(epoch from at)*1000)::float8 AS at_ms
       FROM events WHERE at >= $1 ORDER BY at ASC`,
      [since]
    ),
    db.query<ActionRow>(
      `SELECT DISTINCT ON (lead_id) lead_id, type, (extract(epoch from at)*1000)::float8 AS at_ms
       FROM actions ORDER BY lead_id, at DESC`
    ),
  ]);
  const eventsByLead = new Map<string, EventRow[]>();
  for (const e of eventRes.rows) {
    const list = eventsByLead.get(e.lead_id) ?? [];
    list.push(e);
    eventsByLead.set(e.lead_id, list);
  }
  const actionByLead = new Map(actionRes.rows.map((a) => [a.lead_id, a]));
  return leadRes.rows.map((row) => hydrate(row, eventsByLead.get(row.id) ?? [], actionByLead.get(row.id), now));
}

export async function getLeads(): Promise<Lead[]> {
  const all = await loadAll();
  const rank = (l: Lead) => (l.status === "hot" ? 0 : l.status === "warm" ? 1 : l.lastContactedAt ? 3 : 2);
  return all
    .map((a) => a.lead)
    .sort((a, b) => rank(a) - rank(b) || b.lastActiveAt - a.lastActiveAt);
}

/** The brief: at most 3 hot leads, most urgent first. */
export async function getHotLeads(): Promise<Lead[]> {
  const all = await loadAll();
  return rankHot(all).map((a) => a.lead);
}

export async function getLead(id: string): Promise<Lead | undefined> {
  const all = await loadAll();
  return all.find((a) => a.lead.id === id)?.lead;
}

export async function getStats(leadList: Lead[]) {
  const now = Date.now();
  return {
    hotToday: leadList.filter((l) => l.status === "hot").length,
    activeLeads: leadList.length,
    newThisWeek: leadList.filter((l) => now - l.createdAt <= 7 * DAY_MS).length,
  };
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "lead";
}

async function uniqueId(base: string) {
  const db = await getDb();
  let id = base;
  let n = 1;
  for (;;) {
    const r = await db.query(`SELECT 1 FROM leads WHERE id = $1`, [id]);
    if (r.rows.length === 0) return id;
    id = `${base}-${++n}`;
  }
}

export async function addLead(input: LeadCreateInput): Promise<Lead> {
  const db = await getDb();
  const id = await uniqueId(slugify(input.name));
  await db.query(
    `INSERT INTO leads (id, ghl_contact_id, name, phone, phone_digits, email, email_lc, location, price_range, intent_tag)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      input.contactId ?? null,
      input.name,
      input.phone,
      digitsOf(input.phone),
      input.email ?? null,
      input.email ? input.email.toLowerCase() : null,
      input.location,
      input.priceRange || "Not specified",
      input.location,
    ]
  );
  return (await getLead(id))!;
}

/** Find a lead by id, GoHighLevel contact id, email, then phone. */
export async function findLead(ref: { leadId?: string; contactId?: string; email?: string; phone?: string }): Promise<string | null> {
  const db = await getDb();
  const tries: [string, unknown][] = [];
  if (ref.leadId) tries.push([`SELECT id FROM leads WHERE id = $1`, ref.leadId]);
  if (ref.contactId) tries.push([`SELECT id FROM leads WHERE ghl_contact_id = $1`, ref.contactId]);
  if (ref.email) tries.push([`SELECT id FROM leads WHERE email_lc = $1`, ref.email.trim().toLowerCase()]);
  if (digitsOf(ref.phone).length >= 7) tries.push([`SELECT id FROM leads WHERE phone_digits = $1`, digitsOf(ref.phone)]);
  for (const [text, param] of tries) {
    const r = await db.query<{ id: string }>(text, [param]);
    if (r.rows[0]) return r.rows[0].id;
  }
  return null;
}

export class UnknownLeadError extends Error {}

export async function recordEvent(input: LeadEventInput): Promise<{ lead: Lead; created: boolean }> {
  const db = await getDb();
  let id = await findLead(input);
  let created = false;

  if (!id) {
    // Leads normally originate in GoHighLevel. An event for a contact we haven't seen
    // yet creates the lead, as long as we can identify who it is.
    if (!input.contactId && !input.email && !input.phone) throw new UnknownLeadError("Unknown lead");
    const lead = await addLead({
      name: input.name?.trim() || "New lead",
      phone: input.phone ?? "",
      email: input.email,
      contactId: input.contactId,
      location: "Unknown area",
    });
    id = lead.id;
    created = true;
  } else if (input.contactId) {
    // First time we see this contact id for an existing lead: remember it so notes can be written back.
    await db.query(`UPDATE leads SET ghl_contact_id = $1 WHERE id = $2 AND ghl_contact_id IS NULL`, [input.contactId, id]);
  }

  const at = input.at && Number.isFinite(input.at) ? Math.min(input.at, Date.now()) : Date.now();
  await db.query(
    `INSERT INTO events (lead_id, type, property_id, property_label, site, shared_with, at)
     VALUES ($1,$2,$3,$4,$5,$6, to_timestamp($7))`,
    [id, input.type, input.propertyId ?? "", input.propertyLabel ?? "", input.site ?? null, input.sharedWith ?? null, at / 1000]
  );
  return { lead: (await getLead(id))!, created };
}

/** Records a completed call/text, then writes a note back to GoHighLevel. */
export async function logAction(id: string, type: ContactType, detail?: string): Promise<{ lead: Lead; ghl: string } | undefined> {
  const db = await getDb();
  const lead = await getLead(id);
  if (!lead) return undefined;

  const ins = await db.query<{ id: string }>(`INSERT INTO actions (lead_id, type, detail) VALUES ($1,$2,$3) RETURNING id`, [id, type, detail ?? null]);
  const actionId = ins.rows[0].id;

  const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }).format(new Date());
  const verb = type === "call" ? "called" : "texted";
  const note = `Hobson app: ${AGENT_FIRST_NAME} ${verb} ${lead.name} on ${when} ET.${detail ? ` ${detail}` : ""}`;
  const result = await postNote(lead.ghlContactId, note);
  await db.query(`UPDATE actions SET ghl_status = $1, ghl_error = $2 WHERE id = $3`, [result.status, result.error ?? null, actionId]);

  return { lead: (await getLead(id))!, ghl: result.status };
}

export async function setStage(id: string, stage: LeadStage): Promise<Lead | undefined> {
  const db = await getDb();
  const r = await db.query(`UPDATE leads SET stage = $1 WHERE id = $2 RETURNING id`, [stage, id]);
  return r.rows.length ? getLead(id) : undefined;
}

/** Spoken alerts: leads that became hot since the given time. */
export async function getRecentAlerts(sinceMs: number): Promise<HobsonAlert[]> {
  const all = await loadAll();
  return rankHot(all)
    .filter((a) => (a.hot.triggeredAt ?? 0) >= sinceMs)
    .map(({ lead, hot }) => ({
      leadId: lead.id,
      name: lead.name,
      phone: lead.phone,
      trigger: hot.trigger as SignalTrigger,
      spokenLine: `${lead.name} would be a good lead to call or text.`,
      at: hot.triggeredAt as number,
    }));
}

export async function isDemoMode() {
  return (await getDb()).mode === "demo";
}

export function listDemoProperties() {
  return [
    { propertyId: "boca-bridges-14", propertyLabel: "14 Boca Bridges Way" },
    { propertyId: "delray-ocean-2", propertyLabel: "2 Delray Ocean Ave" },
    { propertyId: "boca-bridges-9", propertyLabel: "9 Boca Bridges Court" },
  ];
}
