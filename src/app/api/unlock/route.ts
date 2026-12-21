import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, expectedSessionToken, passcodeConfigured, timingSafeEqual } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Best-effort brute-force guard (per server instance).
const attempts = new Map<string, { n: number; first: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 6;

export async function POST(request: Request) {
  // Open mode: nothing to unlock. Callers can proceed without a session cookie.
  if (!passcodeConfigured()) return NextResponse.json({ ok: true });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && now - rec.first < WINDOW_MS && rec.n >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Too many tries. Wait a few minutes." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const given = typeof body?.passcode === "string" ? body.passcode.trim() : "";

  if (!given || !timingSafeEqual(given, process.env.APP_PASSCODE!.trim())) {
    attempts.set(ip, rec && now - rec.first < WINDOW_MS ? { n: rec.n + 1, first: rec.first } : { n: 1, first: now });
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }

  attempts.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await expectedSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
