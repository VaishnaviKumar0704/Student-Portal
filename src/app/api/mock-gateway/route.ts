import { PaymentPurpose, PaymentStatus, UserRole } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMockPaymentSecret, signPaymentCallback } from "@/lib/reexam-payment";
import { buildOwnPaymentWhere } from "@/lib/reexam-queries";

const gatewayRequestSchema = z.object({
  paymentId: z.string().min(1).max(64),
  outcome: z.enum(["PAID", "FAILED"]),
});

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid mock gateway request." }, { status: 400 });
  }
  const parsed = gatewayRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid mock gateway request." }, { status: 400 });

  const payment = await prisma.payment.findFirst({
    where: {
      ...buildOwnPaymentWhere(parsed.data.paymentId, user.student.id),
      purpose: PaymentPurpose.REEXAM,
      status: PaymentStatus.PENDING,
    },
    select: { id: true },
  });
  if (!payment) return NextResponse.json({ error: "This payment is no longer available." }, { status: 409 });

  let token: string;
  try {
    token = signPaymentCallback({
      paymentId: payment.id,
      outcome: parsed.data.outcome,
      expiresAt: Date.now() + 5 * 60 * 1000,
    }, getMockPaymentSecret());
  } catch {
    return NextResponse.json({ error: "Payment gateway is not configured." }, { status: 503 });
  }

  const callbackResponse = await fetch(new URL("/api/payments/callback", request.url), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    cache: "no-store",
  });
  const callbackResult = await callbackResponse.json() as { applied?: boolean; replayed?: boolean; error?: string };
  if (!callbackResponse.ok) return NextResponse.json({ error: callbackResult.error ?? "Payment callback failed." }, { status: 502 });

  return NextResponse.json({
    success: callbackResult.applied === true,
    redirectTo: parsed.data.outcome === "PAID" ? `/student/receipts/${payment.id}` : `/pay/mock?paymentId=${encodeURIComponent(payment.id)}`,
  });
}
