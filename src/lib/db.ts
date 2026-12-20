// One tiny database layer. With DATABASE_URL set (Supabase, Neon, Vercel Postgres,
// any Postgres) it talks to that database. Without it, the app runs in DEMO mode on an
// in-memory Postgres (PGlite) so a preview works before the real database exists.
// Demo data disappears on restart and must never hold real leads.
export interface Db {
  mode: "postgres" | "demo";
  query: <T = Record<string, any>>(text: string, params?: unknown[]) => Promise<{ rows: T[] }>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS leads (
  id             text PRIMARY KEY,
  ghl_contact_id text UNIQUE,
  name           text NOT NULL,
  phone          text NOT NULL DEFAULT '',
  phone_digits   text NOT NULL DEFAULT '',
  email          text,
  email_lc       text,
  location       text NOT NULL DEFAULT 'Unknown area',
  price_range    text NOT NULL DEFAULT 'Not specified',
  intent_tag     text,
  stage          text NOT NULL DEFAULT 'Inquired on',
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leads_phone_idx ON leads (phone_digits);
CREATE INDEX IF NOT EXISTS leads_email_idx ON leads (email_lc);

CREATE TABLE IF NOT EXISTS events (
  id             bigserial PRIMARY KEY,
  lead_id        text NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type           text NOT NULL CHECK (type IN ('view','share','mortgage-prequal')),
  property_id    text NOT NULL DEFAULT '',
  property_label text NOT NULL DEFAULT '',
  site           text,
  shared_with    text,
  at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_lead_at_idx ON events (lead_id, at DESC);

CREATE TABLE IF NOT EXISTS actions (
  id         bigserial PRIMARY KEY,
  lead_id    text NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type       text NOT NULL CHECK (type IN ('call','text')),
  detail     text,
  at         timestamptz NOT NULL DEFAULT now(),
  ghl_status text NOT NULL DEFAULT 'pending',
  ghl_error  text
);
CREATE INDEX IF NOT EXISTS actions_lead_at_idx ON actions (lead_id, at DESC);
`;

type Cache = { db?: Promise<Db> };
const g = globalThis as unknown as { __hobsonDb?: Cache };
const cache: Cache = (g.__hobsonDb ??= {});

export function getDb(): Promise<Db> {
  return (cache.db ??= open());
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const { Pool } = await import("pg");
    const local = /localhost|127\.0\.0\.1/.test(url);
    const pool = new Pool({
      connectionString: url,
      max: 3,
      ssl: local || process.env.DATABASE_SSL === "off" ? undefined : { rejectUnauthorized: false },
    });
    const db: Db = { mode: "postgres", query: (text, params) => pool.query(text, params as unknown[]) as never };
    await db.query(SCHEMA);
    return db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const lite = new PGlite();
  const db: Db = { mode: "demo", query: async (text, params) => ({ rows: (await lite.query(text, params as unknown[])).rows as never[] }) };
  // PGlite runs multi-statement scripts through exec.
  await lite.exec(SCHEMA);
  const { seedDemo } = await import("./seed");
  await seedDemo(db);
  return db;
}
