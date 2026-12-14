import { withSafeApiErrors } from "@/lib/safe-api";
import { AcademicApplicationStatus, PaymentPurpose, PaymentStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { academicApplicationInputSchema, buildAcademicApplicationPaymentData } from "@/lib/academic-applications";
import { rejectCrossOriginRequest } from "@/lib/csrf";

async function postHandler(request: Request) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await requireRole("STUDENT");
  if (!user.student) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid application." }, { status: 400 }); }
  const parsed = academicApplicationInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid result and application type." }, { status: 400 });
  const result = await prisma.result.findFirst({
    where: { id: parsed.data.resultId, studentId: user.student.id, publishedAt: { not: null } },
    select: { id: true, courseId: true, termId: true },
  });
  if (!result) return NextResponse.json({ error: "That result is not available on your record." }, { status: 404 });

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      let application = await tx.academicApplication.findUnique({
        where: { studentId_courseId_type: { studentId: user.student!.id, courseId: result.courseId, type: parsed.data.type } },
        select: { id: true, status: true },
      });
      if (application && application.status !== AcademicApplicationStatus.PENDING_PAYMENT) return { kind: "EXISTS" as const };
      if (!application) {
        application = await tx.academicApplication.create({ data: {
          studentId: user.student!.id, resultId: result.id, courseId: result.courseId, termId: result.termId, type: parsed.data.type,
        }, select: { id: true, status: true } });
      }
      const pending = await tx.payment.findFirst({
        where: { studentId: user.student!.id, purpose: PaymentPurpose.ACADEMIC_REQUEST, status: PaymentStatus.PENDING, academicApplications: { some: { id: application.id } } },
        select: { id: true }, orderBy: { createdAt: "desc" },
      });
      if (pending) return { kind: "PAY" as const, paymentId: pending.id };
      const payment = await tx.payment.create({ data: buildAcademicApplicationPaymentData(user.student!.id, application.id, parsed.data.type), select: { id: true } });
      return { kind: "PAY" as const, paymentId: payment.id };
    }, { isolationLevel: "Serializable" });
    if (outcome.kind === "EXISTS") return NextResponse.json({ error: "An application for this course and type already exists." }, { status: 409 });
    return NextResponse.json({ redirectTo: `/pay/mock?paymentId=${encodeURIComponent(outcome.paymentId)}` });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "An application for this course and type already exists." }, { status: 409 });
    }
    throw error;
  }
}

export const POST = withSafeApiErrors(postHandler);
