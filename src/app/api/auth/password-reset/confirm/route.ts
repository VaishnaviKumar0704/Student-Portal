import { withSafeApiErrors } from "@/lib/safe-api";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRequestRateLimit, clientAddressForRateLimit } from "@/lib/rate-limit";
import { completePasswordReset, isResetTokenActive } from "@/lib/password-reset";
import { writeAuditLog } from "@/lib/audit";
import { rejectCrossOriginRequest } from "@/lib/csrf";

const confirmSchema = z.object({ token: z.string().min(1).max(256), password: z.string().max(128) });

async function postHandler(request: Request) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const ip = clientAddressForRateLimit(request);
  if (!checkRequestRateLimit(`password-reset-confirm:${ip}`).allowed) return NextResponse.json({ error: "This reset link is invalid or expired, or the password does not meet the requirements." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid reset request." }, { status: 400 }); }
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
  const result = await completePasswordReset(parsed.data.token, parsed.data.password, async (tokenHash, passwordHash, now) =>
    prisma.$transaction(async (tx) => {
      const token = await tx.passwordResetToken.findUnique({ where: { tokenHash }, select: { userId: true, expiresAt: true } });
      if (!token || !isResetTokenActive(token.expiresAt, now)) return false;
      const consumed = await tx.passwordResetToken.deleteMany({ where: { userId: token.userId, tokenHash, expiresAt: { gt: now } } });
      if (consumed.count !== 1) return false;
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await tx.passwordResetToken.deleteMany({ where: { userId: token.userId } });
      await tx.session.deleteMany({ where: { userId: token.userId } });
      await writeAuditLog(tx, { actorId: token.userId, action: "PASSWORD_RESET", entityType: "User", entityId: token.userId });
      return true;
    }),
  );
  if (result !== "SUCCESS") return NextResponse.json({ error: result === "WEAK_PASSWORD" ? "Use at least 12 characters with uppercase, lowercase, a number, and a symbol." : "This reset link is invalid or expired." }, { status: 400 });
  return NextResponse.json({ success: true });
}

export const POST = withSafeApiErrors(postHandler);
