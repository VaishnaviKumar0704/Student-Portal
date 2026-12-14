import { withSafeApiErrors } from "@/lib/safe-api";
import { UserRole } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMockPaymentSecret, signPaymentCallback } from "@/lib/reexam-payment";
import { buildOwnPendingPaymentWhere } from "@/lib/reexam-queries";
import { rejectCrossOriginRequest } from "@/lib/csrf";

const gatewayRequestSchema = z.object({
  paymentId: z.string().min(1).max(64),
  outcome: z.enum(["PAID", "FAILED"]),
});

async function postHandler(request: NextRequest) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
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
    where: buildOwnPendingPaymentWhere(parsed.data.paymentId, user.student.id),
    select: { id: true, amount: true },
  });
  if (!payment) return NextResponse.json({ error: "This payment is no longer available." }, { status: 409 });

  let token: string;
  try {
    token = signPaymentCallback({
      paymentId: payment.id,
      outcome: parsed.data.outcome,
      amountCents: Math.round(Number(payment.amount) * 100),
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

export const POST = withSafeApiErrors(postHandler);
