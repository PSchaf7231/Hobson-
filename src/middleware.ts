import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSession, passcodeConfigured } from "@/lib/auth";

// Everything is behind the passcode so lead phone numbers are never public.
// Open on purpose: the unlock screen, the PWA install files (browsers fetch these
// without cookies), and /api/events, which has its own shared secret.
const OPEN = [/^\/unlock$/, /^\/api\/unlock$/, /^\/api\/events$/, /^\/manifest\.json$/, /^\/sw\.js$/, /^\/icon-[\w-]+\.png$/, /^\/hobson-icon\.svg$/, /^\/favicon\.ico$/, /^\/_next\//];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (OPEN.some((re) => re.test(pathname))) return NextResponse.next();

  const isApi = pathname.startsWith("/api/");

  if (!passcodeConfigured()) {
    // Fail closed. Only local development may run without a passcode.
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    return isApi
      ? NextResponse.json({ error: "APP_PASSCODE is not set" }, { status: 503 })
      : new NextResponse("This app is locked until APP_PASSCODE is set in the environment.", { status: 503 });
  }

  if (await isValidSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (isApi) return NextResponse.json({ error: "Locked" }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
