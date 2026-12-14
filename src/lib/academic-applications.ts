import { AcademicApplicationStatus, AcademicRequestType, PaymentPurpose, PaymentStatus, type Prisma } from "@prisma/client";
import { z } from "zod";

export const ACADEMIC_REQUEST_FEES_CENTS: Record<AcademicRequestType, number> = {
  PHOTOCOPY: 1000,
  REVALUATION: 3500,
};

export const academicApplicationInputSchema = z.object({
  resultId: z.string().min(1).max(64),
  type: z.nativeEnum(AcademicRequestType),
});

export const adminApplicationUpdateSchema = z.object({
  applicationId: z.string().min(1).max(64),
  status: z.nativeEnum(AcademicApplicationStatus).refine((status) => status !== AcademicApplicationStatus.PENDING_PAYMENT, "Payment status is controlled by the signed gateway callback."),
  remark: z.string().trim().max(2000).nullable(),
});

export function academicRequestFeeCents(type: AcademicRequestType) {
  return ACADEMIC_REQUEST_FEES_CENTS[type];
}

export function buildAcademicApplicationPaymentData(studentId: string, applicationId: string, type: AcademicRequestType) {
  return {
    student: { connect: { id: studentId } },
    purpose: PaymentPurpose.ACADEMIC_REQUEST,
    amount: academicRequestFeeCents(type) / 100,
    currency: "USD",
    status: PaymentStatus.PENDING,
    academicApplications: { connect: [{ id: applicationId }] },
  };
}

export function buildOwnAcademicApplicationWhere(applicationIdFromRequest: string, studentIdFromSession: string): Prisma.AcademicApplicationWhereInput {
  return { id: applicationIdFromRequest, studentId: studentIdFromSession };
}

export function academicApplicationStatusLabel(status: AcademicApplicationStatus) {
  switch (status) {
    case AcademicApplicationStatus.PENDING_PAYMENT: return "Pending payment";
    case AcademicApplicationStatus.SUBMITTED: return "Submitted";
    case AcademicApplicationStatus.UNDER_REVIEW: return "Under review";
    case AcademicApplicationStatus.COMPLETED: return "Completed";
  }
}
