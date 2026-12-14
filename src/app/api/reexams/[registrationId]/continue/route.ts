import { withSafeApiErrors } from "@/lib/safe-api";
import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canContinueReexamPayment, type ReexamRegistrationState } from "@/lib/reexam-registration";
import { buildOwnRegistrationWhere, buildPendingPaymentForRegistrationWhere } from "@/lib/reexam-queries";
import { rejectCrossOriginRequest } from "@/lib/csrf";
import { routeIdSchema } from "@/lib/input-validation";

type ContinueRouteContext = { params: Promise<{ registrationId: string }> };

async function postHandler(request: Request, context: ContinueRouteContext) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.registrationId);
  if (!parsedId.success) return NextResponse.json({ error: "This registration has no pending payment." }, { status: 409 });
  const registrationId = parsedId.data;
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

export const POST = withSafeApiErrors(postHandler);
