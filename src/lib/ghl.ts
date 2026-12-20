// GoHighLevel (LeadConnector) notes. The token is a Private Integration token and
// lives only in the GHL_API_TOKEN environment variable.
const BASE = "https://services.leadconnectorhq.com";

export type GhlResult = { status: "sent" | "failed" | "skipped"; error?: string };

export async function postNote(contactId: string | null, body: string): Promise<GhlResult> {
  const token = process.env.GHL_API_TOKEN?.trim();
  if (!token) return { status: "skipped", error: "GHL_API_TOKEN not set" };
  if (!contactId) return { status: "skipped", error: "lead has no GoHighLevel contact id" };

  try {
    const res = await fetch(`${BASE}/contacts/${encodeURIComponent(contactId)}/notes`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Version: "2021-07-28",
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ body }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { status: "failed", error: `HTTP ${res.status} ${text.slice(0, 200)}` };
    }
    return { status: "sent" };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}
