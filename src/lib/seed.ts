import type { Db } from "./db";

// DEMO MODE ONLY: sample leads so a preview isn't empty before the real database is connected.
const H = 60 * 60 * 1000;
const D = 24 * H;

export async function seedDemo(db: Db) {
  const now = Date.now();
  const leads = [
    { id: "jennifer-martinez", name: "Jennifer Martinez", phone: "(561) 555-0101", location: "Delray Beach", price: "$1.2M–$1.8M", tag: "14 Boca Bridges Way", ago: 6 * D },
    { id: "marcus-thompson", name: "Marcus Thompson", phone: "(561) 555-0102", location: "Boca Raton", price: "$2M–$3M", tag: "9 Boca Bridges Court", ago: 2 * D },
    { id: "isabella-rossi", name: "Isabella Rossi", phone: "(561) 555-0103", location: "Palm Beach", price: "$4.5M–$6M", tag: "212 Ocean Blvd", ago: 1 * D },
    { id: "sophia-chen", name: "Sophia Chen", phone: "(561) 555-0104", location: "Highland Beach", price: "$1.8M–$2.4M", tag: "The Sabbia Penthouse", ago: 3 * D },
  ];
  for (const l of leads) {
    await db.query(
      `INSERT INTO leads (id, name, phone, phone_digits, location, price_range, intent_tag, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7, to_timestamp($8))`,
      [l.id, l.name, l.phone, l.phone.replace(/\D/g, "").slice(-10), l.location, l.price, l.tag, (now - l.ago) / 1000]
    );
  }
  const ev = async (lead: string, type: string, pid: string, label: string, ago: number, extra?: string) =>
    db.query(
      `INSERT INTO events (lead_id, type, property_id, property_label, site, shared_with, at) VALUES ($1,$2,$3,$4,'demo',$5, to_timestamp($6))`,
      [lead, type, pid, label, extra ?? null, (now - ago) / 1000]
    );
  // Jennifer: 3 views of the same home in 24h -> hot (repeat viewing)
  await ev("jennifer-martinez", "view", "boca-bridges-14", "14 Boca Bridges Way", 20 * H);
  await ev("jennifer-martinez", "view", "boca-bridges-14", "14 Boca Bridges Way", 10 * H);
  await ev("jennifer-martinez", "view", "boca-bridges-14", "14 Boca Bridges Way", 2 * H);
  // Isabella: shared a listing -> hot (shared)
  await ev("isabella-rossi", "share", "ocean-blvd-212", "212 Ocean Blvd", 30 * 60 * 1000, "a friend");
  // Marcus: one view only -> warm, not hot
  await ev("marcus-thompson", "view", "boca-bridges-9", "9 Boca Bridges Court", 9 * H);
}
