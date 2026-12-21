import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSession, passcodeConfigured } from "@/lib/auth";

// When APP_PASSCODE is set, everything is behind the passcode so lead phone
// numbers are never public. When it is unset or empty, the app runs open.
// Always open: the unlock screen, the PWA install files (browsers fetch these
// without cookies), and /api/events, which has its own shared secret.
const OPEN = [/^\/unlock$/, /^\/api\/unlock$/, /^\/api\/events$/, /^\/manifest\.json$/, /^\/sw\.js$/, /^\/icon-[\w-]+\.png$/, /^\/hobson-icon\.svg$/, /^\/favicon\.ico$/, /^\/_next\//];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // No passcode configured: skip the lock entirely, including the unlock screen.
  if (!passcodeConfigured()) {
    if (pathname === "/unlock") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (OPEN.some((re) => re.test(pathname))) return NextResponse.next();

  if (await isValidSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const isApi = pathname.startsWith("/api/");
  if (isApi) return NextResponse.json({ error: "Locked" }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
