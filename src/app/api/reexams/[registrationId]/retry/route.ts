import { withSafeApiErrors } from "@/lib/safe-api";
import { ReexamStatus, ResultStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canRetryReexamPayment, buildPendingReexamPaymentData, type ReexamRegistrationState } from "@/lib/reexam-registration";
import { rejectCrossOriginRequest } from "@/lib/csrf";
import { routeIdSchema } from "@/lib/input-validation";

type RetryRouteContext = { params: Promise<{ registrationId: string }> };

async function postHandler(request: Request, context: RetryRouteContext) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const studentId = user.student.id;
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.registrationId);
  if (!parsedId.success) return NextResponse.json({ error: "This failed registration is not available to retry." }, { status: 409 });
  const registrationId = parsedId.data;

  const registration = await prisma.reexamRegistration.findFirst({
    where: { id: registrationId, studentId },
    select: { id: true, status: true, result: { select: { status: true } } },
  });
  if (!registration || !canRetryReexamPayment(registration.status as ReexamRegistrationState) || registration.result?.status !== ResultStatus.FAIL) {
    return NextResponse.json({ error: "This failed registration is not available to retry." }, { status: 409 });
  }

  const payment = await prisma.$transaction(async (tx) => {
    const reopened = await tx.reexamRegistration.updateMany({
      where: { id: registration.id, studentId, status: ReexamStatus.PAYMENT_FAILED },
      data: { status: ReexamStatus.PENDING },
    });
    if (reopened.count !== 1) return null;

    return tx.payment.create({
      data: buildPendingReexamPaymentData(studentId, [registration.id], 1),
      select: { id: true },
    });
  });
  if (!payment) return NextResponse.json({ error: "This registration already has a pending payment." }, { status: 409 });
  return NextResponse.json({ redirectTo: `/pay/mock?paymentId=${encodeURIComponent(payment.id)}` });
}

export const POST = withSafeApiErrors(postHandler);
