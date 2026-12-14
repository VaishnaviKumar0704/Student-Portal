import { withSafeApiErrors } from "@/lib/safe-api";
import { Prisma, ReexamStatus, ResultStatus, UserRole } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseReexamSelection } from "@/lib/reexam-payment";
import { buildPendingReexamPaymentData, planReexamRegistration } from "@/lib/reexam-registration";
import { rejectCrossOriginRequest } from "@/lib/csrf";

class DuplicateRegistrationError extends Error {}

async function postHandler(request: NextRequest) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose one or more failed courses." }, { status: 400 });
  }

  const parsed = parseReexamSelection({ resultIds: formData.getAll("resultIds") });
  if (!parsed.success) return NextResponse.json({ error: "Choose one or more failed courses." }, { status: 400 });

  const studentId = user.student.id;
  const resultIds = [...new Set(parsed.data.resultIds)];
  const failedResults = await prisma.result.findMany({
    where: { id: { in: resultIds }, studentId, status: ResultStatus.FAIL },
    select: { id: true, courseId: true, termId: true },
  });
  if (failedResults.length !== resultIds.length) {
    return NextResponse.json({ error: "One or more selected courses are unavailable for re-examination." }, { status: 400 });
  }

  try {
    const payment = await prisma.$transaction(async (tx) => {
      const registrationIds: string[] = [];
      for (const result of failedResults) {
        const existing = await tx.reexamRegistration.findUnique({
          where: { studentId_courseId_termId: { studentId, courseId: result.courseId, termId: result.termId } },
          select: { id: true, status: true },
        });
        const plan = planReexamRegistration(existing?.status);
        if (plan === "BLOCK") throw new DuplicateRegistrationError();

        if (!existing) {
          const created = await tx.reexamRegistration.create({
            data: { studentId, courseId: result.courseId, termId: result.termId, resultId: result.id, status: ReexamStatus.PENDING },
            select: { id: true },
          });
          registrationIds.push(created.id);
          continue;
        }

        const reopened = await tx.reexamRegistration.updateMany({
          where: { id: existing.id, studentId, status: existing.status },
          data: { status: ReexamStatus.PENDING, resultId: result.id },
        });
        if (reopened.count !== 1) throw new DuplicateRegistrationError();
        registrationIds.push(existing.id);
      }
      return tx.payment.create({
        data: buildPendingReexamPaymentData(studentId, registrationIds, failedResults.length),
        select: { id: true },
      });
    });
    return NextResponse.redirect(new URL(`/pay/mock?paymentId=${encodeURIComponent(payment.id)}`, request.url), 303);
  } catch (error) {
    if (error instanceof DuplicateRegistrationError) {
      return NextResponse.json({ error: "A selected course already has a pending or paid registration." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A selected course already has a re-examination registration." }, { status: 409 });
    }
    throw error;
  }
}

export const POST = withSafeApiErrors(postHandler);
