import { withSafeApiErrors } from "@/lib/safe-api";
import { randomUUID } from "node:crypto";
import { AcademicApplicationStatus, PaymentPurpose, PaymentStatus, ReexamStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getMockPaymentSecret, processSignedPaymentCallback } from "@/lib/reexam-payment";

const callbackRequestSchema = z.object({ token: z.string().min(1).max(8192) });

function createReceiptNumber(now = new Date()) {
  return `NF-RCPT-${now.getUTCFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

async function postHandler(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payment callback." }, { status: 400 });
  }
  const parsed = callbackRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment callback." }, { status: 400 });

  let secret: string;
  try {
    secret = getMockPaymentSecret();
  } catch {
    return NextResponse.json({ error: "Payment gateway is not configured." }, { status: 503 });
  }

  const result = await processSignedPaymentCallback(parsed.data.token, secret, async (claims, tokenHash) =>
    prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: claims.paymentId }, select: { amount: true, status: true } });
      if (!payment || payment.status !== PaymentStatus.PENDING) return false;
      if (Math.round(Number(payment.amount) * 100) !== claims.amountCents) return "AMOUNT_MISMATCH";
      const outcome = claims.outcome === "PAID" ? PaymentStatus.PAID : PaymentStatus.FAILED;
      const paidAt = claims.outcome === "PAID" ? new Date() : undefined;
      const updated = await tx.payment.updateMany({
        where: {
          id: claims.paymentId,
          amount: payment.amount,
          status: PaymentStatus.PENDING,
          callbackTokenHash: null,
          OR: [
            { purpose: PaymentPurpose.REEXAM, registrations: { some: { status: ReexamStatus.PENDING } } },
            { purpose: PaymentPurpose.ACADEMIC_REQUEST, academicApplications: { some: { status: AcademicApplicationStatus.PENDING_PAYMENT } } },
          ],
        },
        data: {
          status: outcome,
          callbackTokenHash: tokenHash,
          paidAt,
          ...(paidAt ? { receiptNumber: createReceiptNumber(paidAt) } : {}),
        },
      });
      if (updated.count !== 1) return false;

      await tx.reexamRegistration.updateMany({
        where: { payments: { some: { id: claims.paymentId } }, status: ReexamStatus.PENDING },
        data: { status: claims.outcome === "PAID" ? ReexamStatus.CONFIRMED : ReexamStatus.PAYMENT_FAILED },
      });
      await tx.academicApplication.updateMany({
        where: { payments: { some: { id: claims.paymentId } }, status: AcademicApplicationStatus.PENDING_PAYMENT },
        data: { status: claims.outcome === "PAID" ? AcademicApplicationStatus.SUBMITTED : AcademicApplicationStatus.PENDING_PAYMENT },
      });
      return true;
    }),
  );

  if (result.kind === "INVALID") return NextResponse.json({ error: "Invalid or expired payment signature." }, { status: 401 });
  if (result.kind === "AMOUNT_MISMATCH") return NextResponse.json({ error: "Payment amount does not match the pending payment." }, { status: 409 });
  return NextResponse.json({
    outcome: result.claims.outcome,
    applied: result.kind === "APPLIED",
    replayed: result.kind === "IGNORED",
  });
}

export const POST = withSafeApiErrors(postHandler);
