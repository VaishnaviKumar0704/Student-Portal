import { UserRole } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRequestRateLimit } from "@/lib/rate-limit";
import { GENERIC_RESET_RESPONSE, requestPasswordReset } from "@/lib/password-reset";

const requestSchema = z.object({ identifier: z.string().trim().min(1).max(254) });

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRequestRateLimit(`password-reset:${ip}`).allowed) return NextResponse.json({ message: GENERIC_RESET_RESPONSE });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: GENERIC_RESET_RESPONSE }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: GENERIC_RESET_RESPONSE });
  const identifier = parsed.data.identifier;
  const message = await requestPasswordReset(identifier, {
    findUser: async (value) => {
      const normalized = value.trim();
      const user = await prisma.user.findFirst({
        where: { isActive: true, OR: [
          { role: UserRole.ADMIN, email: normalized.toLowerCase() },
          { role: UserRole.STUDENT, student: { is: { studentNumber: { equals: normalized, mode: "insensitive" } } } },
        ] },
        select: { id: true },
      });
      return user;
    },
    saveToken: async (userId, tokenHash, expiresAt) => {
      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.deleteMany({ where: { userId } });
        await tx.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } });
      });
    },
    logLink: (link) => { if (process.env.NODE_ENV === "development") console.info(`[password-reset] ${link}`); },
  }, request.url);
  return NextResponse.json({ message });
}
