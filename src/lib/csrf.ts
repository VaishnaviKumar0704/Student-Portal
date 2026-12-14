import { z } from "zod";

const originSchema = z.string().url().refine((origin) => {
  try { return new URL(origin).origin === origin; } catch { return false; }
});

export function isSameOriginRequest(request: Request) {
  const parsedOrigin = originSchema.safeParse(request.headers.get("origin"));
  if (!parsedOrigin.success) return false;
  try {
    return parsedOrigin.data === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function rejectCrossOriginRequest(request: Request) {
  return isSameOriginRequest(request) ? null : Response.json({ error: "Cross-origin request rejected." }, { status: 403 });
}
