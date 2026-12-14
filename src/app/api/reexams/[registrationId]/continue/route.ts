import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canContinueReexamPayment, type ReexamRegistrationState } from "@/lib/reexam-registration";
import { buildOwnRegistrationWhere, buildPendingPaymentForRegistrationWhere } from "@/lib/reexam-queries";

type ContinueRouteContext = { params: Promise<{ registrationId: string }> };

export async function POST(request: Request, context: ContinueRouteContext) {
  void request;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { registrationId } = await context.params;
  const studentId = user.student.id;

  const registration = await prisma.reexamRegistration.findFirst({
    where: buildOwnRegistrationWhere(registrationId, studentId),
    select: { id: true, status: true },
  });
  if (!registration || !canContinueReexamPayment(registration.status as ReexamRegistrationState)) {
    return NextResponse.json({ error: "This registration has no pending payment." }, { status: 409 });
  }

  const payment = await prisma.payment.findFirst({
    where: buildPendingPaymentForRegistrationWhere(registration.id, studentId),
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!payment) return NextResponse.json({ error: "No pending payment is available for this registration." }, { status: 409 });

  return NextResponse.json({ redirectTo: `/pay/mock?paymentId=${encodeURIComponent(payment.id)}` });
}
