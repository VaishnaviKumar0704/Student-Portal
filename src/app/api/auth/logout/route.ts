import { withSafeApiErrors } from "@/lib/safe-api";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/auth-constants";
import { sessionCookieOptions } from "@/lib/auth";
import { rejectCrossOriginRequest } from "@/lib/csrf";

async function postHandler(request: Request) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const cookieStore = await cookies();
  await deleteSession(cookieStore.get(SESSION_COOKIE)?.value);
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}

export const POST = withSafeApiErrors(postHandler);
