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

export async function POST(request: Request) {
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
      const outcome = claims.outcome === "PAID" ? PaymentStatus.PAID : PaymentStatus.FAILED;
      const paidAt = claims.outcome === "PAID" ? new Date() : undefined;
      const updated = await tx.payment.updateMany({
        where: {
          id: claims.paymentId,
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
  return NextResponse.json({
    outcome: result.claims.outcome,
    applied: result.kind === "APPLIED",
    replayed: result.kind === "IGNORED",
  });
}
