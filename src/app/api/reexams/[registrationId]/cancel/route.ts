import { withSafeApiErrors } from "@/lib/safe-api";
import { PaymentPurpose, PaymentStatus, ReexamStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateReexamAmountCents } from "@/lib/reexam-payment";
import { canCancelReexamRegistration, type ReexamRegistrationState } from "@/lib/reexam-registration";
import { buildOwnPendingRegistrationWhere, buildOwnRegistrationWhere } from "@/lib/reexam-queries";
import { rejectCrossOriginRequest } from "@/lib/csrf";
import { routeIdSchema } from "@/lib/input-validation";

type CancelRouteContext = { params: Promise<{ registrationId: string }> };

async function postHandler(request: Request, context: CancelRouteContext) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.registrationId);
  if (!parsedId.success) return NextResponse.json({ error: "Only your pending registrations can be cancelled." }, { status: 409 });
  const registrationId = parsedId.data;
  const studentId = user.student.id;

  const cancelled = await prisma.$transaction(async (tx) => {
    const registration = await tx.reexamRegistration.findFirst({
      where: buildOwnRegistrationWhere(registrationId, studentId),
      select: {
        id: true,
        status: true,
        payments: {
          where: { purpose: PaymentPurpose.REEXAM, studentId },
          select: { id: true, status: true },
        },
      },
    });
    const hasPaidPayment = registration?.payments.some((payment) =>
      payment.status === PaymentStatus.PAID || payment.status === PaymentStatus.SUCCEEDED,
    ) ?? false;
    if (!registration || !canCancelReexamRegistration(registration.status as ReexamRegistrationState, hasPaidPayment)) return false;

    const updated = await tx.reexamRegistration.updateMany({
      where: buildOwnPendingRegistrationWhere(registration.id, studentId),
      data: { status: ReexamStatus.CANCELLED },
    });
    if (updated.count !== 1) return false;

    for (const payment of registration.payments.filter((item) => item.status === PaymentStatus.PENDING)) {
      const remainingPendingCourses = await tx.reexamRegistration.count({
        where: { studentId, status: ReexamStatus.PENDING, payments: { some: { id: payment.id } } },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          registrations: { disconnect: { id: registration.id } },
          ...(remainingPendingCourses > 0 ? { amount: calculateReexamAmountCents(remainingPendingCourses) / 100 } : {}),
        },
      });
    }
    return true;
  });

  if (!cancelled) return NextResponse.json({ error: "Only your pending registrations can be cancelled." }, { status: 409 });
  return NextResponse.json({ success: true });
}

export const POST = withSafeApiErrors(postHandler);
