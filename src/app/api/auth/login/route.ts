import { NextResponse, type NextRequest } from "next/server";
import { authenticate, createSession, sessionCookieOptions } from "@/lib/auth";
import { GENERIC_LOGIN_ERROR, SESSION_COOKIE } from "@/lib/auth-constants";
import { checkLoginRateLimit, resetLoginRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 400 });
  }

  const input = typeof body === "object" && body !== null ? body as Record<string, unknown> : {};
  const identifier = typeof input.identifier === "string" ? input.identifier.trim() : "";
  const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rateLimitKey = `${ipAddress}:${identifier.toLowerCase()}`;
  const limit = checkLoginRateLimit(rateLimitKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const user = await authenticate(identifier, input.password);
  if (!user) return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });

  resetLoginRateLimit(rateLimitKey);
  const session = await createSession(user.id);
  const response = NextResponse.json({
    user: { email: user.email, role: user.role, studentNumber: user.studentNumber },
    redirectTo: user.role === "ADMIN" ? "/admin" : "/student",
  });
  response.cookies.set(SESSION_COOKIE, session.token, { ...sessionCookieOptions, expires: session.expiresAt });
  return response;
}
